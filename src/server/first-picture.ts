// The live server gives every file it is asked for an equal share of the line.
// A page here is made of a hundred small scripts, and its styles had to wait
// among them before anything could be drawn. So the scripts that come with a
// low priority are named in the page, but asked for once it has been drawn.

const LOW = /<link rel="modulepreload" href="([^"]+)" fetchpriority="low"([^>]*)>/g;
const HEAD_END = '</head>';

/** Turns the waiting links into real ones: after the first picture, and the photographs in it. Whatever is wrong with it, the page's own start asks for the same files a little later. */
const RELEASE = `<script>(()=>{const go=()=>document.querySelectorAll('link[rel=later]').forEach((l)=>{l.rel='modulepreload'});
const drawn=()=>{const all=[...document.images].filter((i)=>!i.complete).filter((i)=>i.fetchPriority!='low').map((i)=>new Promise((r)=>{i.addEventListener('load',r);i.addEventListener('error',r)}));Promise.race([Promise.all(all),new Promise((r)=>setTimeout(r,450))]).then(go)};
try{const o=new PerformanceObserver(()=>{o.disconnect();drawn()});o.observe({type:'paint',buffered:true})}catch{addEventListener('load',go)}})()</script>`;

export function lateScripts(head: string) {
  let any = false;
  const page = head.replace(LOW, (_, href: string, rest: string) => {
    any = true;
    return `<link rel="later" href="${href}"${rest}>`;
  });
  return any ? page.replace(HEAD_END, () => RELEASE + HEAD_END) : page;
}

/** The same page, with its scripts asked for after the first picture. What follows the head passes through as it comes. */
export function firstPictureFirst(page: Response) {
  if (!page.body || !page.headers.get('content-type')?.startsWith('text/html')) return page;
  let head = '',
    past = false;
  const body = page.body
    .pipeThrough(new TextDecoderStream() as ReadableWritablePair<string, Uint8Array<ArrayBuffer>>)
    .pipeThrough(
      new TransformStream<string, string>({
        transform(text, out) {
          if (past) return out.enqueue(text);
          head += text;
          past = head.includes(HEAD_END);
          if (past) out.enqueue(lateScripts(head));
        },
        flush(out) {
          if (!past) out.enqueue(head);
        },
      }),
    )
    .pipeThrough(new TextEncoderStream());
  return new Response(body, page);
}
