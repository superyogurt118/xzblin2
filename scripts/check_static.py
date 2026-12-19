from html.parser import HTMLParser
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]


class Parser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.symbols = set()
        self.uses = set()
        self.resources = set()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            self.ids.add(attrs["id"])
        if tag == "symbol" and "id" in attrs:
            self.symbols.add(attrs["id"])
        if tag == "use" and attrs.get("href", "").startswith("#"):
            self.uses.add(attrs["href"][1:])
        if tag == "script" and attrs.get("src"):
            self.resources.add(attrs["src"])
        if tag == "link" and attrs.get("href"):
            self.resources.add(attrs["href"])


def main():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    javascript = (ROOT / "app.js").read_text(encoding="utf-8")
    css = (ROOT / "styles.css").read_text(encoding="utf-8")
    parser = Parser()
    parser.feed(html)
    errors = []
    missing_symbols = parser.uses - parser.symbols
    if missing_symbols:
        errors.append(f"Missing SVG symbols: {sorted(missing_symbols)}")
    missing_ids = set(re.findall(r'\$\("#([A-Za-z0-9_-]+)"\)', javascript)) - parser.ids
    if missing_ids:
        errors.append(f"Missing HTML ids: {sorted(missing_ids)}")
    missing_resources = [resource for resource in parser.resources if not (ROOT / resource).is_file()]
    if missing_resources:
        errors.append(f"Missing local resources: {missing_resources}")
    if css.count("{") != css.count("}"):
        errors.append("Unbalanced CSS braces")
    if errors:
        raise SystemExit("\n".join(errors))
    print(f"Static checks passed: {len(parser.ids)} HTML ids, {len(parser.symbols)} SVG symbols")


if __name__ == "__main__":
    main()
