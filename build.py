"""Build the SETI Swarm Agent Skill and a self-contained offline website."""
import base64
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parent
SITE = ROOT / 'site'
SKILL = 'seti-swarm-skill.zip'
FILES = (
    'SKILL.md', 'METHODS.md', 'sources.json', 'agent.py', 'archive.py',
    'checkpoint.py', 'deep.py', 'evidence.py', 'measure.py', 'spectrum.py',
)


def uri(name, mime):
    encoded = base64.b64encode((SITE / name).read_bytes()).decode('ascii')
    return f'data:{mime};base64,{encoded}'


def build():
    with zipfile.ZipFile(SITE / SKILL, 'w') as archive:
        for name in FILES:
            info = zipfile.ZipInfo('seti-swarm/' + name)
            info.external_attr = 0o100644 << 16
            archive.writestr(info, (SITE / 'skill' / name).read_bytes(), zipfile.ZIP_DEFLATED)

    def read(name):
        return (SITE / name).read_text(encoding='utf-8')

    html = read('index.html').replace('<link rel="stylesheet" href="style.css">',
                                      '<style>' + read('style.css') + '</style>')
    scripts = []
    for name in ('catalog.js', 'i18n.js', 'app.js', 'targets.js', 'map.js'):
        html = html.replace(f'<script defer src="{name}"></script>', '')
        script = read(name)
        if name == 'app.js':
            script = script.replace(f'download href="{SKILL}"',
                                    f'download="{SKILL}" href="{uri(SKILL, "application/zip")}"')
            script = script.replace("if(!location.protocol.startsWith('http'))return", 'return;')
        scripts.append(script)
    html = html.replace('</body>', '<script>' + ';\n'.join(scripts) + '</script></body>')
    html = html.replace('logo.svg', uri('logo.svg', 'image/svg+xml'))
    html = html.replace('href="skill/evidence.py" download',
                        'href="' + uri('skill/evidence.py', 'text/plain') + '" download="evidence.py"')
    out = ROOT / 'dist' / 'SETI-Swarm.html'
    out.parent.mkdir(exist_ok=True)
    out.write_text(html, encoding='utf-8')
    print(out)


if __name__ == '__main__':
    build()
