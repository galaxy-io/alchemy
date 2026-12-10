package contract

import (
	"bytes"
	"testing"

	"github.com/apache/arrow-go/v18/arrow"
	"github.com/apache/arrow-go/v18/arrow/array"
	"github.com/apache/arrow-go/v18/arrow/ipc"
	"github.com/apache/arrow-go/v18/arrow/memory"
)

func extensionField(name string, t arrow.DataType, extension string) arrow.Field {
	f := arrow.Field{Name: name, Type: t}
	if extension != "" {
		f.Metadata = arrow.NewMetadata([]string{extensionNameKey}, []string{extension})
	}
	return f
}

func TestMatchSchemaExtensions(t *testing.T) {
	uuid := &arrow.FixedSizeBinaryType{ByteWidth: 16}
	jsonList := func(extension string) arrow.DataType {
		return arrow.ListOfField(extensionField("item", arrow.BinaryTypes.String, extension))
	}
	tests := []struct {
		name      string
		got, want arrow.Field
		ok        bool
	}{
		{"json matches json", extensionField("a", arrow.BinaryTypes.String, "arrow.json"), extensionField("a", arrow.BinaryTypes.String, "arrow.json"), true},
		{"utf8 is not json", extensionField("a", arrow.BinaryTypes.String, ""), extensionField("a", arrow.BinaryTypes.String, "arrow.json"), false},
		{"json is not utf8", extensionField("a", arrow.BinaryTypes.String, "arrow.json"), extensionField("a", arrow.BinaryTypes.String, ""), false},
		{"uuid matches uuid", extensionField("a", uuid, "arrow.uuid"), extensionField("a", uuid, "arrow.uuid"), true},
		{"binary is not uuid", extensionField("a", uuid, ""), extensionField("a", uuid, "arrow.uuid"), false},
		{"list of json matches", extensionField("a", jsonList("arrow.json"), ""), extensionField("a", jsonList("arrow.json"), ""), true},
		{"list of utf8 is not list of json", extensionField("a", jsonList(""), ""), extensionField("a", jsonList("arrow.json"), ""), false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			violations := matchSchema(arrow.NewSchema([]arrow.Field{tt.got}, nil), arrow.NewSchema([]arrow.Field{tt.want}, nil))
			if ok := len(violations) == 0; ok != tt.ok {
				t.Fatalf("ok = %v, want %v: %v", ok, tt.ok, violations)
			}
		})
	}
}

func TestFieldTypeNamesNestedExtensions(t *testing.T) {
	f := arrow.Field{Name: "tags", Type: arrow.ListOfField(extensionField("item", arrow.BinaryTypes.String, "arrow.json"))}
	if got, want := fieldType(f), "list<arrow.json<utf8>>"; got != want {
		t.Fatalf("fieldType = %q, want %q", got, want)
	}
}

// ipcStream writes one batch of each given row count as an IPC stream.
func ipcStream(t *testing.T, schema *arrow.Schema, rows ...int) []byte {
	t.Helper()
	var buf bytes.Buffer
	w := ipc.NewWriter(&buf, ipc.WithSchema(schema))
	for _, n := range rows {
		b := array.NewInt64Builder(memory.DefaultAllocator)
		for i := range n {
			b.Append(int64(i))
		}
		col := b.NewArray()
		rec := array.NewRecordBatch(schema, []arrow.Array{col}, int64(n))
		if err := w.Write(rec); err != nil {
			t.Fatal(err)
		}
		rec.Release()
		col.Release()
		b.Release()
	}
	if err := w.Close(); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

func TestArrowBatchCounts(t *testing.T) {
	schema := arrow.NewSchema([]arrow.Field{{Name: "id", Type: arrow.PrimitiveTypes.Int64}}, nil)
	c := &arrowContract{input: schema, output: schema}
	in, violations, err := c.EncodeInput(ipcStream(t, schema, 1))
	if err != nil || violations != nil {
		t.Fatalf("EncodeInput: %v %v", err, violations)
	}
	if _, violations, _ := c.EncodeInput(ipcStream(t, schema, 1, 1)); violations == nil {
		t.Fatal("input with two batches was accepted")
	}
	tests := []struct {
		name string
		rows []int
		ok   bool
	}{
		{"same rows", []int{1}, true},
		{"more rows", []int{5}, true},
		{"no rows", []int{0}, true},
		{"several batches", []int{3, 0, 4}, true},
		{"no batch", nil, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, violations, err := c.DecodeOutput(in, ipcStream(t, schema, tt.rows...))
			if err != nil {
				t.Fatal(err)
			}
			if ok := violations == nil; ok != tt.ok {
				t.Fatalf("ok = %v, want %v: %v", ok, tt.ok, violations)
			}
		})
	}
}
