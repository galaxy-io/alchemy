package server

import "testing"

// TestLatchkeyRegistration fails on any annotation Latchkey cannot enforce,
// such as a new RPC with none, without a Latchkey server.
func TestLatchkeyRegistration(t *testing.T) {
	if _, err := NewLatchkeyRegistration("0.0.0"); err != nil {
		t.Fatal(err)
	}
}
