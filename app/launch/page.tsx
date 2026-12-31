import {redirect} from 'next/navigation';
import {opensAt} from '../../src/lib/launch';
import Countdown from './Countdown';

export const dynamic = 'force-dynamic';

export default function Launch(){
  const remaining = opensAt - Date.now();
  if (remaining <= 0) redirect('/');
  return <Countdown remaining={remaining}/>;
}
