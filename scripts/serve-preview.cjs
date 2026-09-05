const http=require('http'),fs=require('fs'),path=require('path');
const root=path.resolve(process.argv[2]), port=Number(process.argv[3]);
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.ttf':'font/ttf','.woff2':'font/woff2','.ico':'image/x-icon'};
http.createServer((req,res)=>{
 let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(403);res.end();return}
 if(!fs.existsSync(file)||fs.statSync(file).isDirectory()) file=path.join(root,'index.html');
 res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
 res.setHeader('Cache-Control','no-store');
 fs.createReadStream(file).pipe(res);
}).listen(port,'127.0.0.1',()=>console.log('Preview http://localhost:'+port));
