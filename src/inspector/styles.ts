export const styles = `
:host {
  all:initial; --lime:#d1fb54; --amber:#ffb330; --muted:#b7b6bd;
  --mono:"IBM Plex Mono", ui-monospace, SFMono-Regular, Consolas, monospace;
  font: 500 15px/1.5 "Inter Variable",system-ui,sans-serif; color:#f9f9fa;
}
* {box-sizing:border-box}
button {font:inherit;color:inherit;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:10px;background:none;border:0;padding:0}
button:focus-visible {outline:2px solid var(--lime);outline-offset:4px}
svg {width:22px;height:22px;flex:none}
aside {position:fixed;inset:0 0 0 auto;z-index:2147483646;overflow:auto;overscroll-behavior:contain;
  width:min(438px,100vw);background:#18191d;padding:0 24px 26px;box-shadow:-8px 0 32px #15171b22}
:host([data-left]:not([data-docked])) aside {inset:0 auto 0 0}
:host([data-docked]) aside {position:relative;inset:auto;min-height:100%;width:100%;box-shadow:none;z-index:auto}
header,.flex,.row {display:flex;align-items:center;justify-content:space-between;gap:12px}
header {height:64px;border-bottom:1px solid #64646a;font-size:21px;font-weight:750;letter-spacing:-.6px}
header span {display:flex;align-items:center;gap:11px}
header span svg {color:var(--lime);width:26px;height:26px}
header button {width:30px;height:30px;border-radius:5px}
header button:hover {background:#393941}
.flex {margin:20px 0 5px;font:500 18px/1.45 var(--mono)}
.status {color:var(--accent);display:inline-flex;align-items:center;gap:10px}
.status:before,.active .value:before {content:"";display:inline-block;width:10px;height:10px;border-radius:50%;background:currentColor}
.source {display:block;max-width:100%;overflow-wrap:anywhere;text-align:left;color:#d4d4d8;font:500 15px/1.55 var(--mono);text-decoration:underline;text-underline-offset:3px}
.source:hover {color:white}
pre {margin:16px 0 22px;white-space:pre-wrap;overflow-wrap:anywhere;font:500 18px/1.6 var(--mono);border:1px solid #48494e;border-radius:9px;padding:10px;background:#1d1e22}
.line {display:block;padding:0 8px;color:#7fdafa;border-radius:4px}
.line em {font-style:normal;color:#ededf3}
.line.active {background:#4b3c1b}
h2 {font-size:21px;letter-spacing:-.5px;line-height:1.3;margin:0 0 10px;font-weight:750}
.row {font:500 16px/1.45 var(--mono);padding:6px 0 6px 34px;position:relative;overflow-wrap:anywhere}
.row:before {content:"";position:absolute;left:9px;top:0;height:100%;border-left:1.5px solid #aaa}
.row:after {content:"";position:absolute;left:9px;top:50%;width:16px;border-top:1.5px solid #aaa}
.row:last-child:before {height:50%}
.value {color:var(--muted);display:flex;align-items:center;gap:9px;flex:none;min-width:76px}
.active .value {color:var(--amber)}
.summary {border-top:1px solid #707076;margin-top:21px;padding-top:20px}
.message {border-left:3px solid var(--accent);padding-left:13px;overflow-wrap:anywhere}
strong {font-size:19px;line-height:1.3;letter-spacing:-.4px;display:block}
p {color:#c3c3cb;margin:3px 0 0;font-size:14px}
footer{display:flex;gap:10px;font-size:18px;font-weight:750;letter-spacing:-.5px;min-height:50px;margin-top:24px;flex-wrap:wrap}
footer button{border-radius:8px;min-height:46px}
footer textarea{flex-basis:100%}
.copy {background:var(--lime);color:#10110b;flex:1}
.save{border:1px solid #62656b;padding:0 18px;font-size:16px}
.save:hover{background:#35373c}
.copy:hover {background:#e1ff88}
.copy svg {width:23px;height:23px}
.outline {position:fixed;pointer-events:none;z-index:2147483645;border:2px solid #842eff;border-radius:8px;box-shadow:0 0 0 1px #ffffff90}
.outline svg {position:absolute;color:#842eff;width:25px;height:25px;bottom:-10px;right:-10px;filter:drop-shadow(0 1px 2px #29125d30)}
.hint {position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147483647;
  pointer-events:none;padding:10px 18px;background:#18191d;color:var(--lime);border-radius:8px;box-shadow:0 3px 20px #0002;text-align:center}
textarea {width:100%;min-height:150px;margin-top:10px;background:#222;color:white;font:13px/1.5 var(--mono)}
@media(min-width:1180px) and (min-height:780px) {
 :host([data-docked]) aside {padding:0 min(2.15vw,34px) 28px}
 :host([data-docked]) header {height:clamp(62px,5vw,76px);font-size:clamp(22px,1.86vw,29px)}
 :host([data-docked]) .flex {font-size:clamp(20px,1.7vw,26px);margin-top:1em}
 :host([data-docked]) .source {font-size:clamp(17px,1.5vw,23px)}
 :host([data-docked]) pre {font-size:clamp(20px,1.8vw,28px);padding:.45em;margin:.83em 0 1em}
 :host([data-docked]) h2 {font-size:clamp(22px,2vw,30px)}
 :host([data-docked]) .row {font-size:clamp(17px,1.66vw,26px);padding:.3em 0 .3em 2.55em}
 :host([data-docked]) .value {min-width:5.6em}
 :host([data-docked]) .summary {margin-top:1.9vw;padding-top:1.9vw}
 :host([data-docked]) .message {padding-left:20px;border-width:4px}
 :host([data-docked]) .row:before {left:17px}
 :host([data-docked]) .row:after {left:17px;width:31px}
 :host([data-docked]) .copy svg,:host([data-docked]) header svg {width:1.25em;height:1.25em}
 :host([data-docked]) .outline {border-width:3px}
 :host([data-docked]) .outline svg {width:34px;height:34px;bottom:-16px;right:-16px}
 :host([data-docked]) strong {font-size:clamp(21px,1.82vw,28px)}
 :host([data-docked]) p {font-size:clamp(16px,1.37vw,21px)}
 :host([data-docked]) footer {font-size:clamp(22px,1.8vw,28px);min-height:2.66em;margin-top:1.28em}
}
aside .linked {--size:clamp(14px,min(1.26vw,1.95vh),19px)}
aside .linked .root-expression{font:500 var(--size)/1.4 var(--mono);color:#88ddff;margin:14px 0 18px;padding:10px 14px}
.definition{padding:10px 0 4px}
.definition+.definition{margin-top:10px;border-top:1px solid #37383e;padding-top:15px}
.binding{display:flex;align-items:center;gap:12px;font:500 var(--size)/1.4 var(--mono)}
.name{overflow-wrap:anywhere;min-width:0;color:#8edcff}
.location{overflow-wrap:anywhere;min-width:0;font-size:.78em;text-decoration:underline;text-underline-offset:3px;color:var(--muted)}
.location:hover{color:var(--lime)}
.hook{font:500 .84em/1.6 var(--mono);color:var(--lime);overflow-wrap:anywhere}
.outcome{margin-left:auto}
.formula{margin:5px 0 6px;color:#adb2bb;overflow-wrap:anywhere;font:500 .88em/1.5 var(--mono)}
.linked .definition {font-size:var(--size)}
:host aside .linked .row,:host([data-docked]) aside .linked .row{font-size:var(--size);padding-top:4px;padding-bottom:4px}
:host aside .linked .value,:host([data-docked]) aside .linked .value{min-width:0}
:host([data-docked]) .linked .row:before,:host([data-docked]) .linked .row:after{left:.65em}
:host([data-docked]) .linked .row:after{width:1.1em}
.linked .row.active{background:#ffb3300d;border-radius:5px}
.linked .row.active .value{padding-right:6px}
:host([data-docked]) .linked+.summary{margin-top:16px;padding-top:18px}
:host([data-docked]) .linked~footer{margin-top:20px;min-height:2.5em;font-size:clamp(18px,1.55vw,24px)}
@media(min-width:851px) and (max-height:920px){
 :host([data-docked]) aside{padding-bottom:12px}
 :host([data-docked]) .dense .definition{padding:3px 0}
 :host([data-docked]) .dense .definition+.definition{margin-top:6px;padding-top:8px}
 :host([data-docked]) .dense .formula{margin:2px 0}
 :host([data-docked]) .dense .root-expression{margin:10px 0}
 :host([data-docked]) .dense+.summary{margin-top:8px;padding-top:10px}
 :host([data-docked]) .dense~footer{margin-top:12px}
}
aside {display:flex;flex-direction:column}
aside > *{flex-shrink:0}
aside section{flex:1 1 auto;overflow-y:auto;overscroll-behavior:contain;min-height:0}
@media(min-width:851px){
 :host([data-docked]) aside {height:calc(100dvh - var(--head,72px))}
}
@media(max-width:850px){
 :host([data-docked]) aside section {overflow:visible;flex:none}
}
@media(max-height:920px) and (min-width:851px){
 :host([data-docked]) header{height:52px;font-size:22px}
 :host([data-docked]) .flex{margin-top:11px;font-size:18px}
 :host([data-docked]) .source{font-size:16px}
 :host([data-docked]) .dense h2{font-size:22px;margin-bottom:5px}
 :host([data-docked]) .dense .definition+.definition{margin-top:4px;padding-top:5px}
 :host([data-docked]) .dense .row{padding-block:3px}
 :host([data-docked]) .dense+.summary strong{font-size:20px}
 :host([data-docked]) .dense+.summary p{font-size:15px}
}
@media(max-width:510px) {
 aside {padding:0 18px 22px}
 pre {font-size:15px}
 .row {font-size:14px}
}
`;
