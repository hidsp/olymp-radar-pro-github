export function Alpine(){
 const trees=(n:number,x:number,y:number,step:number,c:string)=>Array.from({length:n},(_,i)=>{
 const h=12+Math.sin(i*18)**2*52;
 return <path key={i} fill={c} transform={`translate(${x+i*step} ${y+Math.sin(i*.22)*9}) scale(${h/55})`} d="M0 -55L-9 -29L-5 -30L-14 -12L-9 -14L-18 0H18L10 -15L14 -13L5 -32L9 -28Z"/>
 })
 return <svg className="alpine" viewBox="0 0 760 300" preserveAspectRatio="xMaxYMid slice" aria-hidden>
 <defs>
 <linearGradient id="dawn" x2="0" y2="1"><stop stopColor="#92c9ce"/><stop offset=".7" stopColor="#ffdcaa"/></linearGradient>
 <linearGradient id="mist"><stop stopColor="#f4ecda"/><stop offset=".54" stopColor="#f4ecda" stopOpacity="0"/></linearGradient>
 <linearGradient id="lake" x2="0" y2="1"><stop stopColor="#ffd99d"/><stop offset="1" stopColor="#65a8a3"/></linearGradient>
 </defs>
 <rect width="760" height="300" fill="url(#dawn)"/>
 <circle cx="512" cy="111" r="79" fill="#ffe5ae" opacity=".34"/><circle cx="512" cy="111" r="57" fill="#fff1c8"/>
 <path fill="#fff1cd" opacity=".72" d="M263 77q75 -2 89 -10t64 0l38 10M553 95q45 -6 76 -14t63 14"/>
 <path fill="#86acac" d="M0 193L280 119L325 132L399 83L493 148L572 113L621 56L652 73L670 58L760 144V220H0"/>
 <path fill="#f3ebd7" d="M342 121L399 83L454 121L410 103L419 119L396 99L374 117L380 103ZM574 112L621 56L652 73L670 58L714 100L669 73L651 92L627 73L608 113L609 83Z"/>
 <path fill="#53888a" d="M120 210L343 129L410 164L456 156L520 182L587 161L682 104L760 79V219Z"/>
 <path fill="#32676d" d="M0 212L321 156L409 177L483 201H566L760 114V234Z"/>
 <path fill="url(#lake)" d="M0 203H760V300H0Z"/>
 <path fill="#fff3cd" opacity=".65" d="M461 209h111l-78 3M481 220h68l-29 3M445 231h85l-28 2M505 239h66l-39 2M408 248h95l-45 3M550 255h54l-36 2"/>
 <path fill="#1e5454" d="M760 168L698 185L623 218L559 229L659 240L760 232Z"/>
 <path fill="#174445" d="M0 220L280 181L425 212L382 222L330 235L428 257L560 289L760 226V300H0Z"/>
 {trees(29,155,213,8,'#174445')}{trees(16,651,217,8,'#1e5454')}
 <path fill="#102f33" d="M760 190Q700 259 540 272L481 300H760Z"/>
 {trees(20,610,276,8,'#102f33')}{trees(13,668,243,9,'#102f33')}
 <g transform="translate(504 230)"><path d="M0 15V-24L-21 15Z" fill="#fff9df"/><path fill="#c66942" d="M3 15V-15L17 15Z"/><path fill="#2b4747" d="M-25 17H21L15 22H-18Z"/></g>
 <path d="M455 52q6 -2 10 5q2 -8 10 -8m18 -17q4 -1 7 3q2 -6 7 -6m52 26q6 -2 9 4q3 -7 8 -6" stroke="#264846" strokeWidth="2" fill="none"/>
 <rect width="760" height="300" fill="url(#mist)"/>
 </svg>
}
