// The live server gives every file it is asked for an equal share of the line.
// A page here is made of a hundred small scripts, and its styles had to wait
// among them before anything could be drawn. So the scripts that come with a
// low priority are named in the page, but asked for once it has been drawn.
//
// A page that names its first picture in its head wants even more: that picture
// and the styles have the line to themselves, and then the page comes to life.

const LOW = /<link rel="modulepreload" href="([^"]+)" fetchpriority="low"([^>]*)>/g;
const HEAD_END = '</head>';
const PICTURE = /<link[^>]* rel="preload"[^>]* as="image"/;
const SOON = /<link rel="modulepreload" href="([^"]+)"([^>]*)>/g;
const START = /<script type="module" src="(\/assets\/[^"]+)"[^>]*><\/script>/;

/** Turns the waiting links into real ones: after the first picture, and the photographs in it. Whatever is wrong with it, the page's own start asks for the same files a little later. If that start waits too, it goes at the latest soon after the page has loaded. */
const release = (
  longest: number,
) => `<script>(()=>{const go=()=>{document.querySelectorAll('link[rel=later]').forEach((l)=>{l.rel='modulepreload'});document.querySelectorAll('link[rel=start]').forEach((l)=>{const s=document.createElement('script');s.type='module';s.src=l.href;l.replaceWith(s)})};
const drawn=()=>{const all=[...document.images].filter((i)=>!i.complete).filter((i)=>i.fetchPriority!='low').filter((i)=>i.loading!='lazy').map((i)=>new Promise((r)=>{i.addEventListener('load',r);i.addEventListener('error',r)}));Promise.race([Promise.all(all),new Promise((r)=>setTimeout(r,${longest}))]).then(go)};
try{const o=new PerformanceObserver(()=>{o.disconnect();drawn()});o.observe({type:'paint',buffered:true})}catch{}addEventListener('load',()=>setTimeout(go,600))})()</script>`;

export function lateScripts(head: string) {
  const alone = PICTURE.test(head);
  let any = false;
  let page = head.replace(alone ? SOON : LOW, (_, href: string, rest: string) => {
    any = true;
    return `<link rel="later" href="${href}"${rest}>`;
  });
  if (alone) page = page.replace(START, (_, src: string) => `<link rel="start" href="${src}">`);
  return any ? page.replace(HEAD_END, () => release(alone ? 1500 : 450) + HEAD_END) : page;
}

/** The server names the scripts above the page as well. Only the styles stay there. */
export const withoutScripts = (links: string) =>
  links
    .split(/,\s*(?=<)/)
    .filter((link) => !/;\s*as=script/.test(link))
    .join(', ');

/** The same page, with its scripts asked for after the first picture. What follows the head passes through as it comes. */
export async function firstPictureFirst(page: Response) {
  if (!page.body || !page.headers.get('content-type')?.startsWith('text/html')) return page;
  const text = page.body
    .pipeThrough(new TextDecoderStream() as ReadableWritablePair<string, Uint8Array<ArrayBuffer>>)
    .getReader();
  let head = '',
    over = false;
  while (!over && !head.includes(HEAD_END)) {
    const { done, value } = await text.read();
    over = done;
    head += value ?? '';
  }
  const headers = new Headers(page.headers),
    links = headers.get('link');
  if (links && PICTURE.test(head)) {
    const left = withoutScripts(links);
    if (left) headers.set('link', left);
    else headers.delete('link');
  }
  const body = new ReadableStream<string>({
    start(out) {
      out.enqueue(over ? head : lateScripts(head));
      if (over) out.close();
    },
    async pull(out) {
      const { done, value } = await text.read();
      if (done) out.close();
      else out.enqueue(value);
    },
    cancel: (why) => text.cancel(why),
  }).pipeThrough(new TextEncoderStream());
  return new Response(body, { status: page.status, statusText: page.statusText, headers });
}
