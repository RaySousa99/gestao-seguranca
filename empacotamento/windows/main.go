// Gestão de Segurança — aplicativo para Windows.
//
// O sistema fica embutido neste .exe. Ao abrir:
//  1. liga um servidor local (somente neste computador, 127.0.0.1:47823);
//  2. abre o sistema numa janela própria do Microsoft Edge (ou Chrome);
//  3. enquanto a janela estiver aberta, ela avisa o servidor a cada 10 s;
//  4. ao fechar a janela, o servidor percebe e desliga sozinho.
//
// Funciona sem internet; com internet, o sistema sincroniza com o banco online.
package main

import (
	"embed"
	"io"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"sync/atomic"
	"time"
)

//go:embed site
var site embed.FS

const (
	endereco   = "127.0.0.1:47823"
	assinatura = "gestao-seguranca-ok"
)

var (
	ultimoSinal atomic.Int64 // último aviso da janela (unix)
	limite      = segundos("GS_LIMITE", 150) // sem aviso por este tempo → desliga (janela minimizada avisa menos)
	carencia    = segundos("GS_CARENCIA", 180) // tempo para a janela abrir na 1ª vez
)

func segundos(env string, padrao int64) int64 {
	if v, err := strconv.ParseInt(os.Getenv(env), 10, 64); err == nil && v > 0 {
		return v
	}
	return padrao
}

func main() {
	url := "http://" + endereco + "/"
	ln, err := net.Listen("tcp", endereco)
	if err != nil {
		// Porta ocupada: se for o próprio sistema já aberto, só abre outra janela.
		if jaAberto(url) {
			abrir(url)
			return
		}
		mensagem("Gestão de Segurança", "Não foi possível iniciar: a porta 47823 está sendo usada por outro programa.\n\nFeche o outro programa ou reinicie o computador e tente de novo.")
		return
	}

	conteudo, _ := fs.Sub(site, "site")
	arquivos := http.FileServer(http.FS(conteudo))
	mux := http.NewServeMux()
	mux.HandleFunc("/__vivo", func(w http.ResponseWriter, r *http.Request) {
		ultimoSinal.Store(time.Now().Unix())
		w.Header().Set("Cache-Control", "no-store")
		io.WriteString(w, assinatura)
	})
	mux.HandleFunc("/__fechar", func(w http.ResponseWriter, r *http.Request) {
		// a janela está fechando: desliga em ~6 s, a menos que outra janela continue avisando
		ultimoSinal.Store(time.Now().Unix() - limite + 6)
		w.WriteHeader(http.StatusNoContent)
	})
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		ultimoSinal.Store(time.Now().Unix())
		p := r.URL.Path
		if p == "/" || strings.HasSuffix(p, ".html") || strings.HasSuffix(p, "sw.js") || strings.HasSuffix(p, ".webmanifest") {
			w.Header().Set("Cache-Control", "no-cache")
		}
		if strings.HasSuffix(p, ".webmanifest") {
			w.Header().Set("Content-Type", "application/manifest+json")
		}
		if _, err := fs.Stat(conteudo, strings.TrimPrefix(p, "/")); err != nil && p != "/" {
			r.URL.Path = "/" // rotas do sistema voltam para a página inicial
		}
		arquivos.ServeHTTP(w, r)
	})
	go (&http.Server{Handler: mux}).Serve(ln)

	// dá tempo para a janela abrir; depois desliga quando os avisos pararem
	ultimoSinal.Store(time.Now().Unix() + carencia - limite)
	abrir(url)
	for {
		time.Sleep(2 * time.Second)
		if time.Now().Unix()-ultimoSinal.Load() > limite {
			return
		}
	}
}

func jaAberto(url string) bool {
	c := http.Client{Timeout: 2 * time.Second}
	r, err := c.Get(url + "__vivo")
	if err != nil {
		return false
	}
	defer r.Body.Close()
	b, _ := io.ReadAll(r.Body)
	return string(b) == assinatura
}

// abrir tenta Edge e Chrome em "modo aplicativo" com um perfil próprio
// (os dados do sistema neste PC ficam em %LOCALAPPDATA%\GestaoSeguranca).
func abrir(url string) {
	if runtime.GOOS != "windows" || os.Getenv("GS_SEM_JANELA") == "1" {
		return
	}
	local := os.Getenv("LOCALAPPDATA")
	perfil := filepath.Join(local, "GestaoSeguranca", "perfil")
	os.MkdirAll(perfil, 0o755)
	pf, pf86 := os.Getenv("ProgramFiles"), os.Getenv("ProgramFiles(x86)")
	candidatos := []string{
		filepath.Join(pf86, `Microsoft\Edge\Application\msedge.exe`),
		filepath.Join(pf, `Microsoft\Edge\Application\msedge.exe`),
		filepath.Join(local, `Microsoft\Edge\Application\msedge.exe`),
		filepath.Join(pf, `Google\Chrome\Application\chrome.exe`),
		filepath.Join(pf86, `Google\Chrome\Application\chrome.exe`),
		filepath.Join(local, `Google\Chrome\Application\chrome.exe`),
	}
	for _, exe := range candidatos {
		if _, err := os.Stat(exe); err == nil {
			cmd := exec.Command(exe, "--app="+url, "--user-data-dir="+perfil, "--no-first-run", "--no-default-browser-check",
				"--window-size=1366,860", "--disable-features=Translate", "--lang=pt-BR")
			if cmd.Start() == nil {
				go cmd.Wait()
				return
			}
		}
	}
	exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
}
