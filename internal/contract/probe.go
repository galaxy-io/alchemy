package contract

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"maps"
	"reflect"
	"slices"

	"github.com/apache/arrow-go/v18/arrow"
	"github.com/apache/arrow-go/v18/arrow/array"
	"github.com/apache/arrow-go/v18/arrow/ipc"
	"github.com/apache/arrow-go/v18/arrow/memory"
	"github.com/santhosh-tekuri/jsonschema/v6"
	"google.golang.org/protobuf/types/known/structpb"

	functionsv1 "github.com/galaxy-io/alchemy/api/functions/v1"
)

// Probe checks an input as a Contract does and reads the output side from what a function wrote.
type Probe interface {
	// EncodeInput is Contract.EncodeInput. An empty Arrow input becomes the input schema with no rows.
	EncodeInput(in []byte) (*Input, []*functionsv1.ContractViolation, error)
	// Detect returns the contract with its output side read from out.
	Detect(in *Input, out []byte) (*functionsv1.Contract, []*functionsv1.ContractViolation, error)
}

// CompileProbe compiles c's input side only.
func CompileProbe(c *functionsv1.Contract) (Probe, error) {
	switch kind := c.GetKind().(type) {
	case *functionsv1.Contract_JsonSchema:
		in, err := compileSchema(kind.JsonSchema.GetInput())
		if err != nil {
			return nil, fmt.Errorf("json_schema.input: %w", err)
		}
		return &jsonSchemaProbe{input: in, doc: kind.JsonSchema.GetInput()}, nil
	case *functionsv1.Contract_Arrow:
		in, err := parseSchema(kind.Arrow.GetInputSchema())
		if err != nil {
			return nil, fmt.Errorf("arrow.input_schema: %w", err)
		}
		return &arrowProbe{input: in, raw: kind.Arrow.GetInputSchema()}, nil
	case nil:
		return nil, errors.New("contract is required")
	default:
		return nil, fmt.Errorf("unsupported contract kind %T", kind)
	}
}

type arrowProbe struct {
	input *arrow.Schema
	raw   []byte
}

func (p *arrowProbe) EncodeInput(in []byte) (*Input, []*functionsv1.ContractViolation, error) {
	if len(in) == 0 {
		empty, err := emptyBatch(p.input)
		if err != nil {
			return nil, nil, err
		}
		in = empty
	}
	_, rows, violations := readBatch(in, p.input, "input")
	if violations != nil {
		return nil, violations, nil
	}
	return &Input{Wire: in, Rows: rows}, nil, nil
}

func (p *arrowProbe) Detect(in *Input, out []byte) (*functionsv1.Contract, []*functionsv1.ContractViolation, error) {
	schema, rows, violations := readBatch(out, nil, "output")
	if violations != nil {
		return nil, violations, nil
	}
	if rows != in.Rows {
		return nil, []*functionsv1.ContractViolation{
			violation("", "rows", "output has %d rows; the input had %d and the output must be row-aligned", rows, in.Rows),
		}, nil
	}
	raw, err := serializeSchema(contractSchema(schema))
	if err != nil {
		return nil, nil, err
	}
	return &functionsv1.Contract{Kind: &functionsv1.Contract_Arrow{
		Arrow: &functionsv1.ArrowContract{InputSchema: p.raw, OutputSchema: raw},
	}}, nil, nil
}

// emptyBatch is an IPC stream holding s and one batch with no rows.
func emptyBatch(s *arrow.Schema) ([]byte, error) {
	cols := make([]arrow.Array, s.NumFields())
	for i, f := range s.Fields() {
		cols[i] = array.MakeArrayOfNull(memory.DefaultAllocator, f.Type, 0)
	}
	batch := array.NewRecordBatch(s, cols, 0)
	defer batch.Release()
	for _, col := range cols {
		col.Release()
	}
	var buf bytes.Buffer
	w := ipc.NewWriter(&buf, ipc.WithSchema(s))
	if err := w.Write(batch); err != nil {
		return nil, err
	}
	if err := w.Close(); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

// contractSchema keeps what a contract matches on: names, types, nullability and extension names.
func contractSchema(s *arrow.Schema) *arrow.Schema {
	fields := make([]arrow.Field, s.NumFields())
	for i, f := range s.Fields() {
		fields[i] = arrow.Field{Name: f.Name, Type: f.Type, Nullable: f.Nullable}
		if name := extensionName(f); name != "" {
			fields[i].Metadata = arrow.NewMetadata([]string{extensionNameKey}, []string{name})
		}
	}
	return arrow.NewSchema(fields, nil)
}

// serializeSchema is s as an IPC stream holding only the schema.
func serializeSchema(s *arrow.Schema) ([]byte, error) {
	var buf bytes.Buffer
	w := ipc.NewWriter(&buf, ipc.WithSchema(s))
	if err := w.Close(); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

type jsonSchemaProbe struct {
	input *jsonschema.Schema
	doc   *structpb.Struct
}

func (p *jsonSchemaProbe) EncodeInput(in []byte) (*Input, []*functionsv1.ContractViolation, error) {
	if len(in) == 0 {
		return nil, []*functionsv1.ContractViolation{{Message: "input is required: a JSON Schema contract has no empty input to test with"}}, nil
	}
	return (&jsonSchemaContract{input: p.input}).EncodeInput(in)
}

func (p *jsonSchemaProbe) Detect(_ *Input, out []byte) (*functionsv1.Contract, []*functionsv1.ContractViolation, error) {
	var v any
	if err := json.Unmarshal(out, &v); err != nil {
		return nil, []*functionsv1.ContractViolation{{Message: fmt.Sprintf("output is not a JSON value: %v", err)}}, nil
	}
	doc, err := structpb.NewStruct(inferSchema(v))
	if err != nil {
		return nil, nil, err
	}
	return &functionsv1.Contract{Kind: &functionsv1.Contract_JsonSchema{
		JsonSchema: &functionsv1.JsonSchemaContract{Input: p.doc, Output: doc},
	}}, nil, nil
}

// inferSchema is a JSON Schema that one value satisfies. It only states what the value shows, so a null constrains nothing.
func inferSchema(v any) map[string]any {
	switch t := v.(type) {
	case map[string]any:
		schema := map[string]any{"type": "object"}
		if len(t) == 0 {
			return schema
		}
		properties := make(map[string]any, len(t))
		required := make([]any, 0, len(t))
		for _, key := range slices.Sorted(maps.Keys(t)) {
			properties[key] = inferSchema(t[key])
			required = append(required, key)
		}
		schema["properties"] = properties
		schema["required"] = required
		return schema
	case []any:
		schema := map[string]any{"type": "array"}
		if items := inferItems(t); items != nil {
			schema["items"] = items
		}
		return schema
	case string:
		return map[string]any{"type": "string"}
	case float64:
		return map[string]any{"type": "number"}
	case bool:
		return map[string]any{"type": "boolean"}
	default:
		return map[string]any{}
	}
}

// inferItems is the schema every element shares, or nil when they differ or there are none.
func inferItems(values []any) map[string]any {
	if len(values) == 0 {
		return nil
	}
	items := inferSchema(values[0])
	for _, v := range values[1:] {
		if !reflect.DeepEqual(items, inferSchema(v)) {
			return nil
		}
	}
	return items
}
