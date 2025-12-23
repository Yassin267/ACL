export default function Tag({children,type}){
  const cls = type==='ok'?'badge ok':type==='warn'?'badge warn':type==='bad'?'badge bad':'badge';
  return <span className={cls}>{children}</span>;
}
