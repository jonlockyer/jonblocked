import "./room-version.mjs";
import {tracks as radioTracks} from "../games/radio/catalogue.mjs";
import {readFile, writeFile} from "node:fs/promises";
import {dirname, extname, resolve, sep} from "node:path";
import {fileURLToPath} from "node:url";
import {gzipSync} from "node:zlib";
import {build} from "esbuild";
import {parse, parseFragment, serialize} from "parse5";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = resolve(root, "Jonblocked-Offline.html");
const site = "https://jonblocked.com/";
const mimeTypes = {".png":"image/png", ".webp":"image/webp", ".jpg":"image/jpeg", ".svg":"image/svg+xml", ".woff2":"font/woff2"};
const workers = {
  "games/chess/chess.mjs":"./opponent.mjs",
  "games/checkers/checkers.mjs":"./worker.mjs",
};
const portable = {art:{}, games:{}};
const embeddedImages = new Map();

function attribute(node, name) {
  return node.attrs?.find(attr => attr.name === name)?.value;
}
function setAttribute(node, name, value) {
  const attr = node.attrs.find(item => item.name === name);
  if (attr) attr.value = value;
  else node.attrs.push({name, value});
}
function fragment(html) { return parseFragment(html).childNodes[0]; }
function replace(old, node) {
  const parent = old.parentNode;
  node.parentNode = parent;
  parent.childNodes[parent.childNodes.indexOf(old)] = node;
}
function append(parent, node) {
  node.parentNode = parent;
  parent.childNodes.push(node);
}
function script(code) {
  return fragment("<script>" + code.replace(/<\/script/gi, "<\\/script") + "</script>");
}
function* descendants(node) {
  for (const child of [...(node.childNodes ?? [])]) {
    yield child;
    yield* descendants(child);
  }
}
function localPath(owner, url) {
  const path = resolve(dirname(owner), url.split(/[?#]/, 1)[0]);
  if (!path.startsWith(root.endsWith(sep) ? root : root + sep)) throw new Error("Asset outside the repository: " + url);
  return path;
}
async function imageData(path) {
  if (!embeddedImages.has(path)) {
    const mime = mimeTypes[extname(path)];
    if (!mime) throw new Error("Unknown image format: " + path);
    embeddedImages.set(path,"data:" + mime + ";base64," + (await readFile(path)).toString("base64"));
  }
  return embeddedImages.get(path);
}
async function moduleCode(path, workerPath) {
  let bundledWorker;
  if (workerPath) bundledWorker = await moduleCode(localPath(path,workerPath));
  const bundle = await build({
    absWorkingDir:root, entryPoints:[path], bundle:true, write:false, format:"iife",
    target:"es2022", minify:true, legalComments:"inline",
    plugins:workerPath ? [{
      name:"embed-opponent-worker",
      setup(api) {
        api.onLoad({filter:/\.mjs$/}, async args => {
          if (args.path !== path) return;
          const source = await readFile(path,"utf8");
          const needle = new RegExp('new URL\\("' + workerPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + '"\\s*,\\s*import\\.meta\\.url\\)');
          if (!needle.test(source)) throw new Error("Opponent worker path changed in " + path);
          return {
            contents:source.replace(needle, () => 'URL.createObjectURL(new Blob([' +
              JSON.stringify(bundledWorker) + '], {type:"text/javascript"}))'),
            loader:"js", resolveDir:dirname(path),
          };
        });
      },
    }] : [],
  });
  return bundle.outputFiles[0].text;
}

async function inlineDocument(doc, path, main = false) {
  const deferred = [];
  for (const node of descendants(doc)) {
    if (node.tagName === "img" && attribute(node,"src")) {
      setAttribute(node,"src",await imageData(localPath(path,attribute(node,"src"))));
    }
    if (node.tagName === "a" && attribute(node,"data-dj-audio") !== undefined) {
      const audio = await readFile(localPath(path,attribute(node,"href")));
      setAttribute(node,"href","data:audio/mpeg;base64," + audio.toString("base64"));
    }
    if (node.tagName === "link") {
      const rel = attribute(node,"rel"), href = attribute(node,"href");
      if (rel === "stylesheet") {
        const cssPath = localPath(path,href);
        let styles = await readFile(cssPath,"utf8");
        for (const [match,font] of styles.matchAll(/url\("([^"]+\.woff2)"\)/g)) {
          styles = styles.replaceAll(match, 'url("' + await imageData(localPath(cssPath,font)) + '")');
        }
        replace(node,fragment("<style>" + styles + "</style>"));
      } else if (["icon","apple-touch-icon"].includes(rel)) {
        setAttribute(node,"href",await imageData(localPath(path,href)));
      }
    }
    const src = attribute(node,"src");
    if (node.tagName !== "script" || !src) continue;
    const source = localPath(path,src);
    if (main && src.split("?",1)[0] === "jonai.js") {
      node.parentNode.childNodes.splice(node.parentNode.childNodes.indexOf(node),1);
      continue;
    }
    const workerPath = workers[Object.keys(workers).find(key => resolve(root,key) === source)];
    const module = attribute(node,"type") === "module";
    const code = module ? await moduleCode(source, workerPath) : await readFile(source,"utf8");
    const inline = script(code);
    if (module || attribute(node,"defer") !== undefined) {
      deferred.push(inline);
      node.parentNode.childNodes.splice(node.parentNode.childNodes.indexOf(node),1);
    } else replace(node,inline);
  }
  const body = [...descendants(doc)].find(node => node.tagName === "body");
  for (const node of deferred) append(body,node);
  return body;
}

const mainPath = resolve(root,"index.html");
const source = await readFile(mainPath,"utf8");
const catalogue = source.match(/const games = \[\n([\s\S]+?)\n\];/)?.[1];
if (!catalogue) throw new Error("Could not find the game library.");
for (const row of catalogue.split("\n")) {
  const art = row.match(/\bart:"([^"]+)"/)?.[1];
  if (art) portable.art[art] = await imageData(localPath(mainPath,art));
  const url = row.match(/\burl:"(games\/[^"]+\.html)"/)?.[1];
  if (!url || /\bsoon:true\b/.test(row)) continue;
  const path = localPath(mainPath,url);
  const doc = parse(await readFile(path,"utf8"));
  await inlineDocument(doc,path);
  const head = [...descendants(doc)].find(node => node.tagName === "head");
  const bridge = script('Object.defineProperty(window,"localStorage",{value:parent.jonblockedOfflineStorage});');
  bridge.parentNode = head;
  head.childNodes.unshift(bridge);
  // The card-back template in Blackjack inserts its logo after the page loads.
  const logo = await imageData(resolve(root,"jb-mark.png"));
  portable.games[url] = serialize(doc).replaceAll('src="../jb-mark.png"','src="' + logo + '"');
}

const doc = parse(source.replace("<title>Jonblocked</title>","<title>Jonblocked Offline</title>"));
const body = await inlineDocument(doc,mainPath,true);
const byId = id => [...descendants(doc)].find(node => attribute(node,"id") === id);
for (const id of ["chatLaunch","chatPanel","gameChat"]) {
  const node = byId(id);
  node.parentNode.childNodes.splice(node.parentNode.childNodes.indexOf(node),1);
}
const head = [...descendants(doc)].find(node => node.tagName === "head");
append(head,fragment("<style>[hidden]{display:none!important}</style>"));
const assistant = byId("openAssistant").parentNode;
replace(assistant,fragment('<section class="feature"><div><h2>JonAI online</h2><p>Chat and Live Mode are available on the live site.</p><a class="btn small" target="_blank" rel="noopener" href="' + site + '">Open Jonblocked online</a></div></section>'));
const hero = [...descendants(body)].find(node => attribute(node,"class")?.split(" ").includes("hero"));
const heroDescription = [...descendants(hero)].find(node => node.tagName === "p");
append(heroDescription.parentNode,fragment('<p class="offline-note">Offline edition · Games marked Play online need a connection.</p>'));
const description = [...descendants(byId("siteSettings"))].find(node => node.tagName === "p" && node.parentNode?.tagName === "details");
replace(description,fragment("<p>Export your favorites, settings, and game saves to carry them to another copy or browser.</p>"));
const mainScript = [...descendants(doc)].find(node => node.tagName === "script" && node.childNodes[0]?.value.includes("const offlineBundle"));
const storage = await readFile(resolve(root,"offline-storage.js"),"utf8");
const packed = gzipSync(JSON.stringify(portable),{level:9}).toString("base64");
const unpack = await build({
  absWorkingDir:root, bundle:true, write:false, minify:true, format:"iife", target:"es2022",
  stdin:{
    resolveDir:root,
    contents:`import {gunzipSync, strFromU8} from "fflate";
      const bytes = Uint8Array.from(atob(${JSON.stringify(packed)}), char => char.charCodeAt(0));
      window.jonblockedOfflineBundle = JSON.parse(strFromU8(gunzipSync(bytes)));`,
  },
});
const bootstrap = script(storage + "\n" + unpack.outputFiles[0].text);
bootstrap.parentNode = mainScript.parentNode;
mainScript.parentNode.childNodes.splice(mainScript.parentNode.childNodes.indexOf(mainScript),0,bootstrap);
for (const [name, path] of [["PeerJS","games/rooms/LICENSE-peerjs"],["Anton","games/jon-royale/vendor/LICENSE-anton"],["Permanent Marker","games/jon-royale/vendor/LICENSE-permanent-marker"],["Three.js","games/jb-pool/vendor/LICENSE-three"],["Barlow","games/jb-pool/vendor/LICENSE-barlow"],["chess.js","games/chess/vendor/LICENSE"],["fflate","node_modules/fflate/LICENSE"]]) {
  const license = await readFile(resolve(root,path),"utf8");
  append(body,fragment("<!-- Bundled " + name + " license\n" + license + "-->"));
}
// Both game frames read the same recordings. Keep them out of the startup decompression path.
for (const {id, path} of radioTracks) {
  const mp3 = await readFile(resolve(root,"games",path));
  const song = fragment('<script type="audio/mpeg" id="radio-' + id + '"></script>');
  append(song,{nodeName:"#text", value:"data:audio/mpeg;base64," + mp3.toString("base64")});
  append(body,song);
}
for (const cover of new Set(radioTracks.map(t=>t.cover))) {
  const art = fragment('<script type="application/octet-stream" id="art-' + cover + '"></script>');
  append(art,{nodeName:"#text", value:await imageData(resolve(root,"games/radio/art",cover))});
  append(body,art);
}
const html = serialize(doc) + "\n";

if (process.argv.includes("--check")) {
  if (await readFile(output,"utf8") !== html) throw new Error("Offline edition needs rebuilding.");
} else {
  await writeFile(output,html);
}
console.log("Offline edition: " + Object.keys(portable.games).length + " bundled game pages, " + Buffer.byteLength(html) + " bytes.");
