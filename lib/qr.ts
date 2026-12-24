// Offline QR Code Model 2, version 6-L (byte mode), fixed mask 0.
// Intended for short same-site equipment links. No external service.
export function makeQR(value:string):boolean[][]{
 const bytes=[...new TextEncoder().encode(value)];if(bytes.length>134)throw new Error("Link too long for equipment QR");
 const bits:number[]=[];const append=(x:number,n:number)=>{for(let i=n-1;i>=0;i--)bits.push((x>>>i)&1)};
 append(4,4);append(bytes.length,8);for(const b of bytes)append(b,8);append(0,Math.min(4,1088-bits.length));while(bits.length%8)bits.push(0);
 const data:number[]=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((a,b)=>a*2+b,0));for(let i=0;data.length<136;i++)data.push(i%2?17:236);
 const mul=(x:number,y:number)=>{let z=0;for(let i=7;i>=0;i--){z=((z<<1)^((z>>>7)*0x11d))&255;z^=((y>>>i)&1)*x}return z};
 const divisor=Array(18).fill(0);divisor[17]=1;let root=1;for(let i=0;i<18;i++){for(let j=0;j<18;j++){divisor[j]=mul(divisor[j],root);if(j<17)divisor[j]^=divisor[j+1]}root=mul(root,2)}
 const ecc=(block:number[])=>{const r=Array(18).fill(0);for(const b of block){const factor=b^r.shift()!;r.push(0);for(let j=0;j<18;j++)r[j]^=mul(divisor[j],factor)}return r};
 const blocks=[data.slice(0,68),data.slice(68)],ec=blocks.map(ecc),code:number[]=[];for(let i=0;i<68;i++)code.push(blocks[0][i],blocks[1][i]);for(let i=0;i<18;i++)code.push(ec[0][i],ec[1][i]);
 const n=41,m=Array.from({length:n},()=>Array(n).fill(false)),reserved=Array.from({length:n},()=>Array(n).fill(false));
 const set=(x:number,y:number,b:boolean)=>{if(x>=0&&y>=0&&x<n&&y<n){m[y][x]=b;reserved[y][x]=true}};
 const finder=(cx:number,cy:number)=>{for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy));set(cx+dx,cy+dy,d!==2&&d!==4)}};
 for(let i=0;i<n;i++){set(6,i,i%2===0);set(i,6,i%2===0)}finder(3,3);finder(n-4,3);finder(3,n-4);
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(34+dx,34+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);
 const format=0x77c4,bit=(i:number)=>((format>>>i)&1)!==0;
 for(let i=0;i<=5;i++)set(8,i,bit(i));set(8,7,bit(6));set(8,8,bit(7));set(7,8,bit(8));for(let i=9;i<15;i++)set(14-i,8,bit(i));
 for(let i=0;i<8;i++)set(n-1-i,8,bit(i));for(let i=8;i<15;i++)set(8,n-15+i,bit(i));set(8,n-8,true);
 let k=0;for(let right=n-1;right>=1;right-=2){if(right===6)right=5;for(let v=0;v<n;v++){const y=((right+1)&2)===0?n-1-v:v;for(let j=0;j<2;j++){const x=right-j;if(!reserved[y][x]){const b=k<code.length*8?((code[k>>>3]>>>(7-(k&7)))&1)!==0:false;m[y][x]=b!==((x+y)%2===0);k++}}}}
 return m;
}
export function qrSvg(value:string){const matrix=makeQR(value);return '<svg xmlns="http://www.w3.org/2000/svg" width="490" height="490" viewBox="0 0 49 49" shape-rendering="crispEdges"><rect width="49" height="49" fill="white"/><path fill="black" d="'+matrix.flatMap((r,y)=>r.map((on,x)=>on?'M'+(x+4)+' '+(y+4)+'h1v1h-1z':'')).join('')+'"/></svg>'}
