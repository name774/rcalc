# RollCalc PWA

「単価計算」タブでは、名前・価格・個数を1行に入力し、1個あたりの単価を小数第2位まで表示します。初回とリセット後は未入力の1行から始まり、行追加・削除・単価順のソートができます。左の「☰」をマウスまたはタッチでドラッグすると行を並べ替えられ、並び順も保存されます。ハンドルにフォーカスして↑↓キーでも移動できます。入力は専用キー `rollcalc_unit_items` に保存し、他のタブのデータとは分離しています。価格0円は有効、未入力や個数0・負数・小数は未計算（—）として扱います。

公開先: https://tpcalc.1013.workers.dev/

ヘッダーで「トイペ換算」「ティッシュ換算」を切り替えます。トイペは50mシングル、ティッシュは200組入り1箱あたりの価格で比較します。ティッシュの計算式は `税込価格 ÷ (1箱の組数 × 入数) × 200` です（例: 150組×5箱で300円なら80円）。「枚数」ではなく「組数」を入力してください。

商品データはタブごとに保存され、リセットは表示中のタブだけに適用されます。既存のトイペデータはそのまま読み込みます。

ホーム画面から単独ウィンドウで起動でき、一度オンラインで開いてキャッシュが完了するとオフラインでも計算できます。入力値は従来どおり端末のlocalStorageに保存されます。アイコンはWindowsの🧻絵文字を画像化したものです。

## 公開

`dist` が公開用ファイル一式です。HTMLだけでなく、フォルダー内の全ファイルを同じURL構成で配信してください。

Cloudflare WorkersにCLIで公開する場合、Node.js/npmがある環境で、このフォルダーから次を実行します。既存の `tpcalc` を管理しているCloudflareアカウントを使用してください。

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ./build.ps1
npx wrangler login
npx wrangler deploy
```

`wrangler.jsonc` は `dist` の静的ファイルをWorker `tpcalc` に公開する設定です。ローカル確認は `npx wrangler dev` で起動し、表示されるlocalhost URLを開きます。HTMLをファイルとして直接開く方法ではService Workerは動きません。

## インストール

- iPhone/iPad: Safariで公開URLを開き、共有メニューの「ホーム画面に追加」を選択します。
- Android: Chromeで公開URLを開き、メニューの「アプリをインストール」または「ホーム画面に追加」を選択します。
- PC: Chrome/Edgeのアドレスバーまたはメニューに表示されるインストールを選択します。

## 更新と確認

画面・スクリプト・アイコンを変更するときは `sw.js` の `CACHE_NAME` のバージョンも上げ、ビルドして再公開してください。新しいキャッシュは既存のアプリ画面をすべて閉じた後に有効になります。

公開後、オンラインで一度開き、Service Workerの登録完了後に機内モードにして再起動・計算できることを確認してください。端末がサイトデータを削除した場合は再度オンラインアクセスが必要です。

ローカルで確認済み: JavaScript構文、manifest JSONとPNG寸法、Service Workerのキャッシュ登録・旧キャッシュ削除・通信失敗時のフォールバック（模擬環境）、既存の計算結果。実端末でのインストールと公開環境での確認は未実施です。

参考: [MDN PWA](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)、[Cloudflare Static Assets](https://developers.cloudflare.com/workers/static-assets/)
