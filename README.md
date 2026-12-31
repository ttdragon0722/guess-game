# Guess Game

手機猜題派對遊戲。猜的人把手機橫舉在額頭或胸前，螢幕朝外，隊友看題目比劃或描述。

## 玩法

- **按左右**（預設）：以拿手機的人為準，右手按是正確，左手按是 PASS，可在設定對調。
- **傾斜手機**：往下翻是正確，往上翻是 PASS，翻完要回正。需要 HTTPS；iPhone 會詢問權限。
- 遊戲中長按角落的「長按離開」可以退出。

## 本機預覽

```bash
npm start
```

電腦開 `http://localhost:8080`；同一個 Wi-Fi 的手機開終端機列出的另一個網址。
用這種方式連線時不是 HTTPS，手機上不能測試傾斜和離線功能，部署後才行。

## 修改題庫

每個題庫是一個 `data/*.json`：

```json
{
  "version": 1,
  "id": "animals",
  "name": "動物",
  "emoji": "🦒",
  "color": "#FF6B98",
  "about": "點進題庫時顯示的內容說明",
  "howTo": "點進題庫時顯示的玩法",
  "words": ["長頸鹿", "大象"]
}
```

- 每題最多 8 個中文字；英文比較窄，可以長一點，例如 `Stack Overflow`。程式會自動選擇一行或兩行，看哪種字比較大；英文和數字不會被拆開。也可以用 `/` 指定斷行，例如 `霍爾的/移動城堡`。
- 想讓某些題目更常出現，加上 `"boosts": [{ "weight": 4, "words": ["題目"] }]`。一般題目的權重是 1；加權的題目看過後會以四分之一的權重繼續參加抽題。
- 題目用到罕見字時，重跑 `python scripts/build-font.py <字型檔>`，否則該字會改用手機內建字型。
- 新增題庫時，把檔名（不含 `.json`）加進 `data/index.json`。
- `color` 請避開綠色和橘色，這兩色保留給正確和 PASS。

## 部署到 GitHub Pages

不需要 build。推上 GitHub 後，在 Settings → Pages 選擇從 `main` 分支的根目錄發布。
網站更新後，已開過的手機會在下一次開啟時換成新版。新增 JS 或 CSS 檔案時，要同步加進 `sw.js` 的 `FILES`。

## 測試

```bash
npm install
npm test          # 單元測試
npm run test:e2e  # 瀏覽器測試，使用電腦上的 Chrome
```

## 授權

- 字型：Chiron GoRound TC，SIL Open Font License（`fonts/OFL.txt`）
- 動畫：GSAP，[Standard License](https://gsap.com/standard-license)
