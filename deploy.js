/**
 * バリサポ デプロイスクリプト
 * 使い方: node deploy.js
 * Node.jsがない場合: 下のポータブルNodeを使う
 *   %TEMP%\node-portable\node-v24.15.0-win-x64\node.exe deploy.js
 */
const path = require('path')
const fs   = require('fs')
const os   = require('os')

// surge-pkg の場所を探す（TEMP または node_modules）
function findModule(name) {
    const candidates = [
        path.join(os.tmpdir(), 'surge-pkg', 'node_modules', 'surge', 'node_modules', name),
        path.join(__dirname, 'node_modules', name),
    ]
    for (const c of candidates) {
        if (fs.existsSync(c)) return c
    }
    throw new Error(`Module "${name}" not found. Run: npm install --prefix %TEMP%\\surge-pkg surge`)
}

const tar   = require(findModule('tar'))
const axios = require(findModule('axios'))

const siteDir   = __dirname
const domain    = 'barisapo.surge.sh'
const token     = '401b499a6ebc3cf07cd8f7d9ccb2eb16'
const parentDir = path.dirname(siteDir)
const dirName   = path.basename(siteDir)

const files = ['index.html', 'main.js', 'style.css'].map(f => path.join(dirName, f))

const stream = tar.c({ gzip: true, cwd: parentDir, portable: true, mtime: new Date(0) }, files)

console.log(`Deploying to https://${domain} ...`)
axios.default.put(`https://surge.surge.sh/${domain}`, stream, {
    auth: { username: 'token', password: token },
    headers: { 'Content-Type': 'application/x-tar', 'Transfer-Encoding': 'chunked' },
    maxBodyLength: Infinity,
    maxContentLength: Infinity
}).then(r => {
    console.log(`✅ 公開完了: https://${domain}`)
}).catch(e => {
    console.error('❌ 失敗:', e.response ? `${e.response.status} ${JSON.stringify(e.response.data)}` : e.message)
    process.exit(1)
})
