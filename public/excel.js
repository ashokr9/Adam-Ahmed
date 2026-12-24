// Browser-side Excel export. The input is exactly the authorized rows shown by the app.
// ZIP with raw DEFLATE streams, local file headers and a central directory.
const encoder=new TextEncoder()
const crcTable=Array.from({length:256},(_,v)=>{
 for(let i=0;i<8;i++)v=v&1?0xedb88320^(v>>>1):v>>>1
 return v>>>0
})
function binary(...parts){
 const out=[]
 for(const [n,count] of parts)for(let i=0;i<count;i++)out.push((n>>>(8*i))&255)
 return new Uint8Array(out)
}
async function pack(files){
 const local=[],index=[]
 let offset=0,size=0
 for(const [path,content] of Object.entries(files)){
  const name=encoder.encode(path),bytes=encoder.encode(content)
  let crc=-1
  for(const b of bytes)crc=crcTable[(crc^b)&255]^(crc>>>8)
  const deflate=typeof CompressionStream==='function'&&typeof window!=='undefined'
  const data=deflate?new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()):bytes
  const header=binary([20,2],[0,2],[deflate?8:0,2],[0,2],[33,2],[~crc,4],[data.length,4],[bytes.length,4],[name.length,2],[0,2])
  local.push(binary([0x04034b50,4]),header,name,data)
  index.push(binary([0x02014b50,4],[20,2]),header,binary([0,2],[0,2],[0,2],[0,4],[offset,4]),name)
  offset+=30+name.length+data.length
  size+=46+name.length
 }
 const n=Object.keys(files).length
 return new Blob([...local,...index,binary([0x06054b50,4],[0,4],[n,2],[n,2],[size,4],[offset,4],[0,2])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
}
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const xml=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const col=i=>String.fromCharCode(65+i)
const formula=(f,v)=>({f,v})
function styles(){
 const fonts=[['1F2849',10,false],['FFFFFF',17,true],['495878',10,false],['FFFFFF',10,true],['23375C',10,true]]
 const formats=[[1,2,0],[2,3,0],[3,4,0],...[5,6,7].flatMap(fill=>[0,164,165,166,167].map(num=>[fill===7?4:0,fill,num]))]
 return `<styleSheet xmlns="${ns}"><numFmts count="4"><numFmt numFmtId="164" formatCode="#,##0.00;[Red](#,##0.00);0.00"/><numFmt numFmtId="165" formatCode="dd mmm yyyy"/><numFmt numFmtId="166" formatCode="0.0%"/><numFmt numFmtId="167" formatCode="#,##0"/></numFmts>
 <fonts count="5">${fonts.map(([c,s,b])=>'<font>'+(b?'<b/>':'')+'<sz val="'+s+'"/><color rgb="FF'+c+'"/><name val="Calibri"/></font>').join('')}</fonts>
 <fills count="8"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${['23264F','F9ECCE','38496B','FFFFFF','F1F5FA','DCEDE8'].map(c=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+c+'"/><bgColor indexed="64"/></patternFill></fill>').join('')}</fills>
 <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
 <cellXfs count="${formats.length+1}"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${formats.map(([font,fill,num])=>'<xf numFmtId="'+num+'" fontId="'+font+'" fillId="'+fill+'" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" indent="1" horizontal="'+(num?'right':'left')+'"/></xf>').join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
}
function cell(ref,v,style){
 const start='<c r="'+ref+'" s="'+style+'"'
 if(typeof v==='number')return start+'><v>'+v+'</v></c>'
 if(v?.f)return start+'><f>'+xml(v.f)+'</f><v>'+v.v+'</v></c>'
 return start+' t="inlineStr"><is><t xml:space="preserve">'+xml(v??'')+'</t></is></c>'
}
function sheet(name,data,day,note){
 const keys=Object.keys(data[0]||{Result:''})
 const count=data.length,end=count+4,last=col(Math.max(keys.length-1,3))
 const widths=keys.map(k=>Math.max(k.length+8,/Date|Start|End|Joined/.test(k)?20:16,...data.slice(0,1200).map(r=>Math.min(90,String(r[k]??'').length+5))))
 const row=(i,body,h=21)=>'<row r="'+i+'" ht="'+h+'" customHeight="1">'+body+'</row>'
 const kind=k=>/AED|Points \/ h|Expected/.test(k)?1:/Date|Joined|Start|End/.test(k)?2:k.includes('%')?3:4
 const content=data.map((r,j)=>{
  const i=j+5
  return row(i,keys.map((k,x)=>{
   let v=r[k]
   if(kind(k)===2&&typeof v==='string')v=Date.parse(v)/86400000+25569
   if(k.includes('%')&&typeof v==='number')v/=100
   if(k==='Total AED'&&keys.includes('Base AED'))v=formula('ROUND('+col(keys.indexOf('Base AED'))+i+'+'+col(keys.indexOf('OT AED'))+i+',2)',v)
   if(k==='Gap')v=formula('MAX(0,ROUNDUP('+col(keys.indexOf('Target'))+i+'-'+col(keys.indexOf('Expected'))+i+',0))',v)
   return cell(col(x)+i,v,4+j%2*5+(typeof v==='number'||v?.f?kind(k):0))
  }).join(''))
 }).join('')
 const totals=keys.map((k,x)=>{
  if(!x)return cell('A'+(end+1),count?'Filtered totals':'No records',14)
  if(!count||typeof data[0][k]!=='number'||/ID|Points \/ h|%|^id$/.test(k))return cell(col(x)+(end+1),'',14)
  const c=col(x),value=data.reduce((v,r)=>v+r[k],0)
  return cell(c+(end+1),formula('ROUND(SUBTOTAL(109,'+c+'5:'+c+end+'),2)',Math.round(value*100)/100),14+kind(k))
 }).join('')
 return `<worksheet xmlns="${ns}"><sheetPr><tabColor rgb="FF323963"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="21"/><cols>${widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+Math.max(w,keys.length<5?30:17)+'" customWidth="1"/>').join('')}</cols><sheetData>
 ${row(1,cell('A1','TBC AI   /   '+name,1),36)}${row(2,cell('A2','TOUCH BRIDGE CONTRACTING LLC    •    Synthetic demo    •    '+day,2),25)}${row(3,cell('A3',note,2),24)}
 ${row(4,keys.map((k,x)=>cell(col(x)+'4',k,3)).join(''),26)}${content}${row(end+1,totals,26)}</sheetData>
 ${count?'<autoFilter ref="A4:'+col(keys.length-1)+end+'"/>':''}<mergeCells count="3">${[1,2,3].map(i=>'<mergeCell ref="A'+i+':'+last+i+'"/>').join('')}</mergeCells>
 ${keys.includes('Progress %')?'<conditionalFormatting sqref="'+col(keys.indexOf('Progress %'))+'5:'+col(keys.indexOf('Progress %'))+end+'"><cfRule type="dataBar" priority="1"><dataBar><cfvo type="num" val="0"/><cfvo type="num" val="1"/><color rgb="FF63C6B1"/></dataBar></cfRule></conditionalFormatting>':''}
 <pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`
}
async function excelBook(tabs,day){
 const files={}
 const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.'
 const link=(id,type,target)=>'<Relationship Id="rId'+id+'" Type="'+rel+'/'+type+'" Target="'+target+'"/>'
 const wrap=s=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+s+'</Relationships>'
 files['_rels/.rels']=wrap(link(1,'officeDocument','xl/workbook.xml'))
 files['xl/styles.xml']=styles()
 files['xl/_rels/workbook.xml.rels']=wrap(tabs.map((_,i)=>link(i+1,'worksheet','worksheets/sheet'+(i+1)+'.xml')).join('')+link(tabs.length+1,'styles','styles.xml'))
 files['xl/workbook.xml']='<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><bookViews><workbookView activeTab="0"/></bookViews><sheets>'+tabs.map(([name],i)=>'<sheet name="'+xml(name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>'
 files['[Content_Types].xml']='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+mime+'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="'+mime+'styles+xml"/>'+tabs.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="'+mime+'worksheet+xml"/>').join('')+'</Types>'
 tabs.forEach(([name,data,note],i)=>files['xl/worksheets/sheet'+(i+1)+'.xml']=sheet(name,data,day,note))
 return pack(files)
}
