from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent


def test_carpetas_base():
    for carpeta in ["frontend", "backend", "ai-service", "infra", "tests", "docs"]:
        assert (RAIZ / carpeta).is_dir(), f"falta la carpeta {carpeta}/"
        assert (RAIZ / carpeta / "README.md").is_file(), f"falta {carpeta}/README.md"


def test_live_console():
    html = (RAIZ / "frontend" / "live-console" / "index.html").read_text(encoding="utf-8")
    assert "<html" in html.lower()


def test_aplicacion_web():
    app = RAIZ / "frontend" / "app"
    assert (app / "package.json").is_file(), "falta frontend/app/package.json"
    assert (app / "index.html").is_file()
    for pagina in ["Login", "Dashboard", "Library", "SongDetail", "Recommendations", "LiveConsole", "Lab"]:
        assert (app / "src" / "pages" / f"{pagina}.tsx").is_file(), f"falta la pantalla {pagina}"


def test_documentacion():
    docs = RAIZ / "docs"
    assert (docs / "NEURA_MIX_requisitos_y_arquitectura_cloud.md").is_file()
    assert (docs / "NEURA_MIX_requisitos_y_arquitectura_cloud.pdf").is_file()
    assert (docs / "diagramas" / "NEURA_MIX_arquitectura_AWS.drawio").is_file()
