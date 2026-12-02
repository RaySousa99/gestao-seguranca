//go:build !windows

package main

import "fmt"

func mensagem(titulo, texto string) { fmt.Println(titulo + ": " + texto) }
