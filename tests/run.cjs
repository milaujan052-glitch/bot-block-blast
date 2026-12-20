const fs=require('fs')
const files=['src/rules','tests/rules','src/model','src/profile','src/strategy','src/vision','tests/solver','tests/vision']
const source=files.map(f=>fs.readFileSync(f+'.js','utf8')).join('\n;\n')
new Function('require',source)(require)
