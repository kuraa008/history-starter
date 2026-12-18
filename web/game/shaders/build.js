// Собирает файлы шейдеров в shaders.js, чтобы index.html открывался двойным щелчком, без сервера.
// Запуск после правки .glsl, .vert или .frag:  node build.js
const fs = require('fs'), path = require('path');
const files = fs.readdirSync(__dirname).filter(f => /\.(glsl|vert|frag)$/.test(f)).sort();
const out = Object.fromEntries(files.map(f => [f, fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/\r\n/g, '\n')]));
fs.writeFileSync(path.join(__dirname, 'shaders.js'), '/* Создан командой node build.js, руками не править. */\nwindow.SHADERS = ' + JSON.stringify(out, null, 1) + ';\n');
console.log('shaders.js: ' + files.join(', '));
