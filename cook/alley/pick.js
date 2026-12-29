/* 재료 읽기, 냉장고 재료로 찾기, "오늘 뭐 먹지? 골라줘". 화면과 3D 를 몰라도 되는 계산만 모았다.
   레시피의 재료 글("햄/소시지 · 양파 조금")을 읽어 꼭 필요한 재료와 없어도 되는 재료로 나눈다. */
const Pick=(()=>{
/* 앞에 있을수록 먼저 맞춘다. [이름, 글에서 찾는 모양] */
const VOCAB=[
['유부','유부'],['삼각김밥','삼각김밥'],['핫케이크 믹스','핫케이크 ?믹스'],['바나나 브레드','바나나 브레드'],['짜장가루','짜장'],['카레가루','카레'],['바비큐소스','바비큐'],['스테이크소스','스테이크소스'],['굴소스','굴소스'],
['토마토소스','토마토소스'],['딸기잼','딸기잼'],['연유','연유'],['유자청','유자'],['아이스크림','아이스크림'],['크림치즈','크림치즈'],['리코타치즈','리코타'],['페타치즈','페타'],['할루미 치즈','할루미|구워 먹는 치즈'],['고르곤졸라','고르곤졸라'],['부라타','부라타'],
['치즈','치즈|모짜렐라|체다|파마산|그뤼에르'],['요거트','요거트'],['생크림','생크림'],['초고추장','초고추장'],['고추장','고추장'],['고춧가루','고춧가루|파프리카가루'],['고추기름','고추기름'],['두반장','두반장'],['쌈장','쌈장'],
['참치액','참치액|액젓'],['참기름','참기름|들기름'],['식용유','식용유|고기 기름'],['올리브유','올리브'],['버터','버터'],['마요네즈','마요'],['케첩','케첩'],['머스터드','머스터드'],['발사믹','발사믹|드레싱'],['바질페스토','페스토'],['간장','간장'],['된장','된장'],
['소금','소금'],['설탕','설탕|알룰로스|시럽'],['물엿','물엿|올리고당'],['꿀','꿀'],['식초','식초'],['맛술','맛술|청주'],['후추','후추'],['깨','깨소금|통깨|참깨|^깨'],['와사비','와사비'],['향신료','월계수|정향|시나몬|바닐라익|너트맥|파슬리|딜|바질|민트|페페론치노|케이퍼|슈가파우더|치아씨드|후리카케|우스터|스프|치킨스톡|다시다|베이킹파우더|BP|산초|베지마이트'],
['불닭볶음면','불닭'],['라면','라면'],['우동면','우동'],['소면','소면'],['스파게티','스파게티|푸실리|마카로니'],['또띠아','또띠아'],['잉글리시 머핀','잉글리시 머핀'],['베이글','베이글'],['크루아상','크루아상'],['바게트','바게트|치아바타'],['모닝빵','모닝빵|햄버거 번|브리오슈 번'],['식빵','식빵|사워도우|브리오슈|호밀빵|통밀빵|두꺼운 빵|구운 빵'],
['떡','떡|쌀떡|밀떡'],['밥','밥'],['메밀가루','메밀가루'],['밀가루','밀가루|박력분'],['전분','전분'],['오트밀','오트밀|귀리'],['그래놀라','그래놀라'],
['닭고기','닭|치킨'],['베이컨','베이컨'],['스팸','스팸'],['소시지','소시지|페퍼로니'],['햄','햄'],['소고기','소고기|우삼겹|차돌|부챗살|국거리'],['돼지고기','돼지|삼겹|목살|앞다리|대패|다진 고기|등심'],
['훈제연어','훈제연어'],['연어','연어'],['새우','새우'],['바지락','바지락'],['문어','문어'],['명란','명란'],['어묵','어묵'],['참치','참치'],['게맛살','크래미|맛살'],['날치알','날치알'],['생선회','회 '],['생선','생선|서더리'],['김','김가루|재래김|^김$'],['미역','미역'],
['계란','계란|달걀|노른자|반숙란|수란'],['우유','우유|두유'],['두부','두부'],['베이크드빈','빈스|베이크드빈|흰콩'],['완두콩','완두콩'],['콩나물','콩나물'],['숙주','숙주'],['김치','김치|묵은지'],
['양파','양파'],['대파','대파|쪽파|송송 파|^파$'],['마늘','마늘'],['생강','생강'],['감자','감자'],['고구마','고구마'],['당근','당근'],['양배추','양배추'],['양상추','양상추|상추|어린잎|샐러드|쌈채소'],['애호박','애호박'],['오이','오이'],['무','무 |^무$'],['버섯','버섯|양송이'],['파프리카','파프리카|피망'],['고추','고추'],['시금치','시금치'],['부추','부추'],['깻잎','깻잎'],['미나리','미나리'],['케일','케일'],['비트','비트'],
['옥수수콘','옥수수|스위트콘'],['토마토','토마토'],['아보카도','아보카도'],['바나나','바나나'],['딸기','딸기'],['블루베리','블루베리|베리류'],['사과','사과'],['오렌지','오렌지'],['레몬','레몬|라임'],['파인애플','파인애플'],['대추','대추'],['밤','밤'],['견과류','견과|땅콩'],['배 음료','배음료'],
['비스킷','다이제|비스킷'],['코코아가루','코코아'],['커피','커피|에스프레소|카누|콜드브루'],['육수','육수|면수|쌀뜨물'],['물','물|얼음'],
].map(([n,p])=>[n,new RegExp(p)]);
/* 어느 집에나 있다고 보는 것. 없다고 세지 않는다 */
const BASIC=new Set(['고추장','고춧가루','참치액','참기름','식용유','올리브유','마요네즈','케첩','간장','된장','소금','설탕','물엿','꿀','식초','맛술','후추','깨','향신료','마늘','육수','물','굴소스']);
/* 넓게 말해도 알아듣는다 */
const WIDE={고기:['돼지고기','소고기','닭고기'],빵:['식빵','모닝빵','바게트','베이글','크루아상','잉글리시 머핀'],면:['라면','우동면','소면','스파게티'],국수:['소면'],파스타:['스파게티'],파:['대파'],달걀:['계란'],콘:['옥수수콘'],옥수수:['옥수수콘'],채소:['양파','당근','양배추','양상추','애호박','시금치','버섯'],과일:['바나나','딸기','블루베리','사과','오렌지'],치즈:['치즈','크림치즈','리코타치즈','페타치즈','할루미 치즈','고르곤졸라','부라타']};
const TOOLS=/종이호일|꼬치|용기|찻잔|트레이|체크리스트|단백질 안주|불판/;
const name=t=>{const v=VOCAB.find(([,re])=>re.test(t));return v?v[0]:null;};
/* 괄호 밖에서만 자른다 */
function cut(s,re){const o=[];let d=0,b='';for(let i=0;i<s.length;i++){const c=s[i];if(c==='(')d++;if(c===')')d--;const m=!d&&s.slice(i).match(re);if(m&&m.index===0){o.push(b);b='';i+=m[0].length-1;}else b+=c;}o.push(b);return o.map(x=>x.trim()).filter(Boolean);}
function read(r){
  const need=[],extra=new Set();
  for(const line of r.ing)for(const p of cut(line.replace(/^[^(:]{1,9}:\s*/,''),/^(?:\s·\s|\s\+\s|,\s|·)/)){
    if(TOOLS.test(p))continue;
    const maybe=/선택|생략|없으면 빼|있으면|안 매운맛|아이용은|곁들|꿀팁/.test(p),main=p.replace(/\([^)]*\)/g,''),or=[...p.matchAll(/\((?:또는|없으면)\s*([^)]*)\)/g)].map(m=>m[1]);
    const any=[...new Set([...main.split(/\/(?!\d)|\s(?:또는|이나)\s/),...or.flatMap(x=>x.split(/[+/]/))].map(name).filter(Boolean))];
    if(!any.length)continue;
    if(maybe||any.some(x=>BASIC.has(x)))any.forEach(x=>extra.add(x));else if(!need.some(n=>n.some(x=>any.includes(x))))need.push(any);
  }
  return{need,extra};
}
const memo=new WeakMap(),of=r=>{let v=memo.get(r);if(!v)memo.set(r,v=read(r));return v;};
/* 사용자가 쓴 글 → 낱말. 아는 재료면 재료 이름으로, 아니면 글 그대로 */
const words=q=>[...new Set(String(q).split(/[\s,./·]+/).map(x=>x.trim()).filter(Boolean))];
const known=w=>WIDE[w]||(name(w)?[name(w)]:null);
/* "고기"처럼 여러 재료를 뜻하는 말. 이 말로만 맞으면 어느 재료인지 확인해야 한다 */
const broad=w=>WIDE[w]&&WIDE[w].length>1;
/* 가진 재료로 만들 수 있는 정도. hit 쓰는 재료, miss 더 있어야 하는 재료,
   check 넓은 말로만 맞아서 그 재료가 맞는지 확인할 재료("고기"는 있는데 돼지고기인지 모름) */
function match(r,have){
  const{need,extra}=of(r),hit=new Set(),miss=[],check=[];
  const sets=have.map(w=>[w,known(w)]);
  for(const n of need){const h=sets.filter(([,k])=>k&&k.some(x=>n.includes(x)));if(!h.length){miss.push(n[0]);continue;}
    h.forEach(([w])=>hit.add(w));if(h.every(([w])=>broad(w)&&!n.includes(name(w))))check.push(n.find(x=>h.some(([,k])=>k.includes(x))));}
  for(const[w,k]of sets)if(k?k.some(x=>extra.has(x)):r.ing.join(' ').includes(w))hit.add(w);
  return{r,hit:[...hit],miss,check};
}
/* 받침이 있으면 '이', 없으면 '가' */
const ga=s=>{const c=s.charCodeAt(s.length-1)-44032;return c>=0&&c<11172&&c%28?'이':'가';};
/* 더 있어야 할 재료와 종류를 확인할 재료를 한 문장으로. 둘 다 있으면 어느 하나만이라고 읽히지 않게 */
function lack(miss=[],check=[]){const m=miss.join(', '),c=check.join(', ');
  if(miss.length&&check.length)return`${m}${ga(m)} 더 있어야 하고, ${c}인지도 확인해요.`;
  if(miss.length)return`${m}만 더 있으면 돼요.`;
  return check.length?`${c}인지 확인해요.`:'';}
/* 찾기: 가게를 가리지 않고 한 번에. 요리 이름으로도 찾는다 */
function search(list,q,chosen=[]){
  const have=[...new Set([...chosen,...words(q)])],text=String(q).trim();
  if(!have.length)return{have,ready:[],check:[],near:[],more:[],named:[]};
  const named=text?list.filter(r=>r.name.includes(text)):[],strange=words(q).filter(w=>!known(w)&&!list.some(r=>r.ing.join(' ').includes(w)));
  const m=list.filter(r=>!named.includes(r)).map(r=>match(r,have.filter(w=>!strange.includes(w)))).filter(x=>x.hit.length).sort((a,b)=>a.miss.length-b.miss.length||b.hit.length-a.hit.length);
  return{have,strange,named,ready:m.filter(x=>!x.miss.length&&!x.check.length),check:m.filter(x=>!x.miss.length&&x.check.length),near:m.filter(x=>x.miss.length>0&&x.miss.length<3),more:m.filter(x=>x.miss.length>2)};
}
/* 골라줘 */
const DRINK=/^(c6[4-9]|c7\d|n-tb-.*|n-bbq-sauce|n-bbq-pajeori|n-sashimi-chogochu)$/;
const LOTS=/^(c20|c36|c38|c40|n-bbq-grill|n-bbq-bossam|n-sashimi-seodeori|n-cn-tangsuyuk|n-fr-onion)$/;
const SHARE=/^(c2[0358]|c3[4-9]|c4[02-4789]|c63|e0[23]|e14|n-bbq-(grill|bossam|kimchibok)|n-sashimi-(seodeori|bajirak|hoe-muchim)|n-cn-(tangsuyuk|kkanpung)|n-gm-kimchijjigae|n-fr-onion|pz0[1-7]|br06|br09|eu02|eu04|c81|c82)$/;
const HOT=['고추장','고춧가루','고추기름','두반장','초고추장','고추','와사비','불닭볶음면','김치'];
const KIDNO=/^(n-sashimi-.*|n-iz-.*|c01|c17|c18|c44|c45|c46|e15|br02|br07|pz08|pz13|au02|au04|eu08)$/;
const spicy=r=>{const{need,extra}=of(r);if(need.flat().some(x=>HOT.includes(x)))return true;return[...extra].some(x=>HOT.includes(x))&&!/안 매운|\(아이용은 생략\)|생략 가능|안 매운맛은 생략|고추장 0\.5\(선택\)/.test(r.name+r.ing.join(' '));};
const mins=r=>{const m=/(\d+)분/.exec(r.time);return m?+m[1]:999;};
const WHO={solo:r=>!LOTS.test(r.id),two:()=>true,kid:r=>!KIDNO.test(r.id)&&!spicy(r),many:r=>SHARE.test(r.id)};
/* 조건에 맞는 요리 n개. 하나도 없으면 시간, 재료 순서로 조건을 풀고 무엇을 풀었는지 알려 준다 */
function choose(list,{who='two',max=0,have=[]}={},n=1,seen=new Set(),rnd=Math.random){
  const pool=list.filter(r=>!DRINK.test(r.id)&&r.steps.length&&WHO[who](r)),inTime=r=>!max||mins(r)<=max;
  const uses=a=>{if(!have.length)return a.map(r=>({r,hit:[],miss:[],check:[]}));const m=a.map(r=>match(r,have)).filter(x=>x.hit.some(w=>(known(w)||[]).some(k=>of(x.r).need.some(q=>q.includes(k)))));if(!m.length)return[];const b=Math.min(...m.map(x=>x.miss.length));return m.filter(x=>x.miss.length<=Math.max(b,1));};
  let loose='',c=uses(pool.filter(inTime));
  if(!c.length&&max&&have.length){c=uses(pool);loose='time';}
  if(!c.length){c=pool.filter(inTime).map(r=>({r,hit:[],miss:[],check:[]}));loose=have.length?'have':'';}
  if(!c.length){c=pool.map(r=>({r,hit:[],miss:[],check:[]}));loose='time';}
  let f=c.filter(x=>!seen.has(x.r.id));if(f.length<n){c.forEach(x=>seen.delete(x.r.id));f=c;}
  const out=[],bag=f.map(x=>({x,k:Math.pow(rnd(),1/(1+x.hit.length*2+(x.miss.length||x.check.length?0:1)))})).sort((a,b)=>b.k-a.k);
  for(const{x}of bag.slice(0,n)){seen.add(x.r.id);out.push(x);}
  return{list:out,loose,count:c.length};
}
return{of,match,search,choose,mins,spicy,known,words,lack};
})();
if(typeof module!=='undefined')module.exports=Pick;
