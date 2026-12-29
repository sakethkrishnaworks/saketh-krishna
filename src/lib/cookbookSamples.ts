export type SamplePage = {src:string; label:string; alt:string};

export function chooseSamples(text:string[],pageCount:number) {
  // Leave at least one page private. For scanned files, skip the cover.
  if (pageCount<2) return [];
  const skip = /copyright|all rights reserved|about the author|how to use this book|how to read a recipe|kitchen essentials|disclaimer|isbn/i;
  const contents = text.findIndex(t=>/\b(?:table of contents|contents|recipe index)\b/i.test(t.slice(0,180)));
  const recipe = text.findIndex((t,i)=>i!==contents && !skip.test(t) && /\bingredients?\b/i.test(t) &&
    /\b(?:method|directions|instructions|preparation|steps|procedure)\b/i.test(t));
  const picks:{page:number;label:string}[]=[];
  const limit=pageCount>=5 ? 2 : 1;
  if (contents>=0) picks.push({page:contents+1,label:'Contents'});
  if (recipe>=0 && picks.length<limit) picks.push({page:recipe+1,label:'Sample recipe'});
  for (let i=1;i<text.length && picks.length<limit;i++){
    if (i===contents || i===recipe || skip.test(text[i])) continue;
    picks.push({page:i+1,label:'Page '+(i+1)});
  }
  return picks;
}
