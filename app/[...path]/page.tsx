import App from '../../src/App';
import { paths, adminPages } from '../../src/lib/pages';

export const dynamicParams = false;
export function generateStaticParams() {
  return [...Object.values(paths).filter(path => path !== '/'), ...adminPages.map(name => '/admin/'+name)]
    .map(path => ({path:path.slice(1).split('/')}));
}
export async function generateMetadata({params}:{params:Promise<{path:string[]}>}) {
  const {path}=await params;
  const title=path.map(part=>part[0].toUpperCase()+part.slice(1)).join(' · ');
  return {title:title+' | Fit Kaizen', robots: path[1]==='confirmation' || ['account','admin'].includes(path[0]) ? {index:false,follow:false} : undefined};
}
export default function Page(){ return <App/>; }
