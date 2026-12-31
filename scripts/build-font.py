"""重新產生 fonts/round-black.woff2(只有更換字型時才需要執行)。

用法: python scripts/build-font.py <ChironGoRoundTC[wght].ttf>
收錄 Big5 常用字 5401 個、題庫與介面用到的字,所以平常改題庫不必重跑。
"""
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
WEIGHT = 900


def big5_common():
    trails = [*range(0x40, 0x7F), *range(0xA1, 0xFF)]
    pairs = (bytes([lead, trail]) for lead in range(0xA4, 0xC7) for trail in trails)
    return {char for pair in pairs for char in pair.decode("big5", "ignore")}


def project_chars():
    files = [ROOT / "index.html", *ROOT.glob("data/*.json"), *ROOT.glob("js/**/*.js")]
    return {char for file in files for char in file.read_text("utf-8")}


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    chars = big5_common() | project_chars() | {chr(c) for c in range(0x20, 0x7F)} | set("，。！？、：；「」（）・…")
    options = subset.Options(flavor="woff2", layout_features=["kern"], hinting=False)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=[ord(c) for c in chars])
    font = TTFont(sys.argv[1])
    subsetter.subset(font)  # 先縮減字集再固定字重,速度快很多
    font = instantiateVariableFont(font, {"wght": WEIGHT})
    output = ROOT / "fonts" / "round-black.woff2"
    subset.save_font(font, str(output), options)
    print(f"{output.name}: {output.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
