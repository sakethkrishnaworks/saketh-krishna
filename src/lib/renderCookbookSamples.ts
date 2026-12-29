import { chooseSamples, type SamplePage } from './cookbookSamples';

export async function renderCookbookSamples(data:Uint8Array):Promise<SamplePage[]> {
  const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');
  const {createCanvas}=await import('@napi-rs/canvas');
  const task=getDocument({
    data, isEvalSupported:false, maxImageSize:18_000_000,
    standardFontDataUrl:process.cwd()+'/node_modules/pdfjs-dist/standard_fonts/',
  });
  try {
    const pdf=await task.promise;
    const text:string[]=[];
    for(let i=1;i<=Math.min(pdf.numPages,14);i++){
      const page=await pdf.getPage(i);
      const content=await page.getTextContent();
      text.push(content.items.map(item=>'str' in item?item.str:'').join(' ').replace(/\s+/g,' '));
      page.cleanup();
      if(chooseSamples(text,pdf.numPages).filter(p=>!p.label.startsWith('Page ')).length===2) break;
    }
    const result:SamplePage[]=[];
    for(const {page:number,label} of chooseSamples(text,pdf.numPages)){
      const page=await pdf.getPage(number);
      const base=page.getViewport({scale:1});
      const viewport=page.getViewport({scale:1600/Math.max(base.width,base.height)});
      const canvas=createCanvas(Math.ceil(viewport.width),Math.ceil(viewport.height));
      await page.render({viewport,canvasContext:canvas.getContext('2d') as unknown as CanvasRenderingContext2D}).promise;
      const bytes=await canvas.encode('webp',82);
      result.push({label,alt:label+' · Cookbook page '+number,src:'data:image/webp;base64,'+bytes.toString('base64')});
      page.cleanup();
    }
    return result;
  } finally {
    await task.destroy();
  }
}
