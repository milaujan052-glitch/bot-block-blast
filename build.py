"""Bundle an offline, dependency-free HTML file with a dedicated solver worker."""
from pathlib import Path
import base64

root = Path(__file__).resolve().parent
def read(name):
    return (root / "src" / name).read_text(encoding="utf-8")

core = read("rules.js") + "\n" + read("model.js")
main = "\n".join([core] + [read(name+".js") for name in
                          ["vision","capture","advice","app","editor"]])
image = base64.b64encode((root / "image.png").read_bytes()).decode()
page = (read("index.html")
        .replace("/*STYLE*/",read("style.css"))
        .replace("/*CORE*/",core)
        .replace("/*ENGINE*/",read("profile.js")+"\n"+read("strategy.js")+"\n"+read("worker.js"))
        .replace("/*MAIN*/",main)
        .replace("/*IMAGE*/","data:image/png;base64,"+image))
(root / "BlocPilot.html").write_text(page, encoding="utf-8")
