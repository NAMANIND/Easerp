const fs=require('fs'),path=require('path');
const dir=__dirname,tpl=fs.readFileSync(path.join(dir,'overview.template.html'),'utf8');
const html=tpl.replace(/\{\{IMG:([a-z-]+)\}\}/g,(_,n)=>'data:image/jpeg;base64,'+fs.readFileSync(path.join(dir,'shots',n+'.jpg')).toString('base64'));
fs.writeFileSync(path.join(dir,'overview.artifact.html'),html);
const full='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'+html.replace(/^<title>/,'<title>')+'</head></html>';
// standalone file: put everything in head/body properly
const m=html.match(/^([\s\S]*?<\/style>)([\s\S]*)$/);
fs.writeFileSync(path.join(dir,'Easerp-walkthrough.html'),'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+m[1]+'</head><body>'+m[2]+'</body></html>');
console.log('artifact',(fs.statSync(path.join(dir,'overview.artifact.html')).size/1048576).toFixed(2)+' MB','standalone',(fs.statSync(path.join(dir,'Easerp-walkthrough.html')).size/1048576).toFixed(2)+' MB');
