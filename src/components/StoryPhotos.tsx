import styles from './StoryPhotos.module.css';
import SmartImage from './SmartImage';
import {storyFrame} from '../lib/storyFrames';

type Props = {
  images:string[];
  name:string;
  eager?:boolean;
  mode?:'card'|'home'|'dialog'|'admin';
};

export default function StoryPhotos({images,name,eager=false,mode='card'}:Props){
  const photos=images.map(src=>({src,frame:storyFrame(src)}));
  const total=photos.reduce((sum,{frame})=>sum+(frame?.ratio ?? 0.75),0);
  const limit={home:400,card:440,admin:180,dialog:720}[mode];
  return <span className={styles.pair}
    style={{maxWidth:mode==='dialog' ? 'min('+total*limit+'px,'+total*67+'dvh)' : total*limit+'px'}}>
    {photos.map(({src,frame},i)=>{
      const ratio=frame?.ratio ?? 0.75;
      return <span key={src} className={styles.frame} style={{aspectRatio:ratio,flex:(ratio/total*100)+' 1 0%'}}>
        <SmartImage src={src} alt={name+' progress photo '+(i+1)} eager={eager}
          className={frame?styles.framed:styles.original} style={frame?.style}/>
      </span>;
    })}
  </span>;
}
