// Each rectangle is measured against the public photo scaled to 220 units tall.
// Coordinates are left, top, right, bottom. The files and face masks stay intact.
type Frame = readonly [number, number, number, number];
const frames: Record<number, readonly [Frame, Frame]> = {
  15: [[48,82,113,207],[53,28,137,195]],
  1: [[24,0,134,220],[23,17,138,220]],
  2: [[38,19,119,220],[34,48,102,220]],
  3: [[3,19,129,220],[33,25,132,220]],
  4: [[0,61,39.7,220],[6,60,60.8,220]],
  5: [[11,85,63,205],[10,46,160,220]],
  6: [[62,40,142,220],[53,0,132,218]],
  7: [[13,43,125,220],[44,25,118,220]],
  8: [[47,39,107,205],[48,47,110,220]],
  9: [[6,9,97,220],[15,41,72,192]],
  10:[[30,13,99,220],[19,40,102,220]],
  11:[[46,8,126,220],[17,25,98,220]],
  12:[[0,34,124,220],[26,32,87,214]],
  13:[[38,41,101,218],[38,30,124,220]],
};

export function storyFrame(src:string){
  if(src === '/testimonials/pavan.webp') return {ratio: 900/900, style:{height:'114%',left:'-11%',top:'-7%'}};
  const match=/^\/testimonials\/(\d+)-([01])\.webp$/.exec(src);
  const box=match && frames[Number(match[1])]?.[Number(match[2])];
  if(!box) return null;
  const [left,top,right,bottom]=box;
  const width=right-left, height=bottom-top;
  return {
    ratio:width/height,
    style:{
      height:220/height*100+'%',
      left:-left/width*100+'%',
      top:-top/height*100+'%',
    },
  };
}
