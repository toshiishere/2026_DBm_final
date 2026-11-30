const main=document.querySelector('#main'), modal=document.querySelector('#modal');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=x=>'NT$ '+Number(x||0).toLocaleString('zh-TW');
const list=(x,k)=>Array.isArray(x)?x:(x?.[k]||x?.items||x?.data||[]);
let bag=[],member=null,products=[],cats=[];function load(){count()}function persist(){count()}function count(){document.querySelector('#count').textContent=bag.reduce((s,x)=>s+x.quantity,0)}
async function call(k,...a){return API[k](...a)}
function art(p){let shoe=Number(p.category_id)<=2;return `<svg viewBox="0 0 300 200" role="img" aria-label="商品示意圖"><rect width="300" height="200" fill="#e7e9e1"/>${shoe?'<path d="M35 125 Q70 125 92 75 L125 88 165 125 Q200 142 250 137 Q275 145 266 162 L40 162 Q25 150 35 125" fill="#faf9f5" stroke="#344b40" stroke-width="4"/><path d="M35 151 H267 M110 97 l35 22 m-45 -10 l35 22" stroke="#344b40" stroke-width="5"/>':'<path d="M100 42 L130 30 Q150 52 170 30 L200 42 250 85 220 115 196 93 196 172 104 172 104 93 80 115 50 85Z" fill="#a6b6a3" stroke="#344b40" stroke-width="3"/>'}</svg>`}function image(p){let u=p.image_url;return u&&/^(https?:\/\/|\/images\/)/i.test(u)?`<img src="${esc(u)}" alt="${esc(p.product_name)}" loading="lazy" data-category="${Number(p.category_id)}">`:art(p)}
function show(html){main.innerHTML=`<p class="notice">資料由後端提供；目前尚無會員身分驗證，請僅使用課程測試資料。</p>`+html}function fail(e){
    const p=document.createElement("p");p.className="notice";
    let message=e.message||String(e);
    if(e.status===404 && e.path?.startsWith('/members/')) message='找不到這位顧客，請重新從會員中心的下拉選單選擇。';
    else if(e instanceof TypeError && /fetch|network/i.test(message)) message='無法連線，請確認網路與服務狀態後再試。';
    p.textContent='操作失敗：'+message;main.prepend(p);alert(p.textContent);
}function run(fn){return async(...a)=>{try{await fn(...a)}catch(e){fail(e)}}}function open(html){modal.innerHTML='<button onclick="modal.close()">關閉</button>'+html;modal.showModal()}
async function catalog(){cats=list(await call('getCategories'),'categories');products=list(await call('getProducts',{active_only:true,limit:200}),'products');show(`<section class="hero"><div><small>THE EVERYDAY COLLECTION</small><h1>走出自己的風格。</h1><p>探索日常鞋履與服飾，找到適合你的下一件單品。</p><button onclick="document.querySelector('#collection').scrollIntoView()">立即選購</button></div>${art({category_id:1})}</section><h2 id="collection">探索系列</h2><div class="toolbar"><input id="q" placeholder="搜尋商品" oninput="draw()"><select id="cat" onchange="draw()"><option value="">所有分類</option>${cats.map(c=>`<option value="${+c.category_id}">${esc(c.category_name)}</option>`).join('')}</select><select id="sort" onchange="draw()"><option value="">預設排序</option><option value="asc">價格低到高</option><option value="desc">價格高到低</option></select></div><div class="grid" id="tiles"></div>`);draw()}
function draw(){let q=document.querySelector('#q').value.toLowerCase(),c=document.querySelector('#cat').value,s=document.querySelector('#sort').value;let ps=products.filter(p=>(!c||p.category_id==c)&&p.product_name.toLowerCase().includes(q));if(s)ps.sort((a,b)=>(a.price-b.price)*(s==='asc'?1:-1));document.querySelector('#tiles').innerHTML=ps.map(p=>`<article class="tile">${image(p)}<small class="muted">${esc(cats.find(c=>c.category_id==p.category_id)?.category_name)}</small><h3>${esc(p.product_name)}</h3><p class="price">${money(p.price)}</p><button onclick="detail(${+p.product_id})">查看商品</button></article>`).join('')||'沒有符合的商品'}
async function detail(id){let p=await call('getProduct',id);p=p.product||p;let vs=p.variants||[],r=list(await call('getReviews',id),'reviews');open(`<h2>${esc(p.product_name)}</h2><div class="tile">${image(p)}</div><p>${esc(p.description)}</p><p class="price">${money(p.price)}</p><form id="add"><label>顏色 / 尺寸<select name="variant" required>${vs.filter(v=>v.stock_qty>0).map(v=>`<option value="${+v.variant_id}">${esc(v.color)} / ${esc(v.size)}（庫存 ${+v.stock_qty}）</option>`).join('')}</select></label><label>數量<input name="quantity" type="number" min="1" value="1" required></label><button ${vs.some(v=>v.stock_qty>0)?'':'disabled'}>加入購物袋</button></form><h3>顧客評論</h3>${r.map(x=>`<p>${'★'.repeat(Math.max(0,Math.min(5,+x.rating||0)))} ${esc(x.content)}</p>`).join('')||'尚無評論'}`);document.querySelector('#add').onsubmit=run(async e=>{e.preventDefault();let f=new FormData(e.target),v=vs.find(v=>v.variant_id==f.get('variant')),n=+f.get('quantity'),old=bag.find(x=>x.variant_id==v.variant_id);if(n+(old?.quantity||0)>v.stock_qty)throw Error('庫存不足');if(old)old.quantity+=n;else bag.push({variant_id:v.variant_id,product_id:id,name:p.product_name,price:+p.price,quantity:n,spec:v.color+' / '+v.size});persist();modal.close();cartPage()})}
function cartPage(){show(`<h1>購物袋</h1><div class="panel scroll"><table><tr><th>商品</th><th>數量</th><th>小計</th><th></th></tr>${bag.map((x,i)=>`<tr><td>${esc(x.name)}<br><small>${esc(x.spec)}</small></td><td><input style="width:80px" type="number" min="1" value="${x.quantity}" onchange="change(${i},this.value)"></td><td>${money(x.price*x.quantity)}</td><td><button onclick="bag.splice(${i},1);persist();cartPage()">移除</button></td></tr>`).join('')}</table><h2>預估合計 ${money(bag.reduce((s,x)=>s+x.price*x.quantity,0)+(bag.length?60:0))}</h2><p>運費 NT$ 60；實際金額由後端計算。</p><button onclick="checkout()" ${bag.length?'':'disabled'}>前往結帳</button></div>`)}function change(i,v){if(Number.isInteger(+v)&&+v>0)bag[i].quantity=+v;persist();cartPage()}
async function account(){
    // Load all existing customers so selection never relies on guessing an ID.
    const customers=[];
    for(let offset=0;;offset+=200){
        const page=list(await call('getMembers',{limit:200,offset}),'members');
        customers.push(...page);
        if(page.length<200)break;
    }
    const previous=member;
    if(member && !customers.some(c=>Number(c.member_id)===member)) member=null;
    show(`<h1>會員中心</h1><div class="panel">
        <p>選擇顧客後，查看該顧客的地址與訂單。</p>
        ${previous&&!member?'<p role="status">先前選擇的顧客已不存在，請重新選擇。</p>':''}
        <label for="customer-select">顧客 / 會員
            <select id="customer-select" ${customers.length?'':'disabled'}>
                <option value="">${customers.length?'請選擇顧客':'目前沒有顧客，請先新增'}</option>
                ${customers.map(c=>`<option value="${Number(c.member_id)}" ${Number(c.member_id)===member?'selected':''}>${esc(c.member_name)}（#${Number(c.member_id)} · ${esc(c.email)}）</option>`).join('')}
            </select>
        </label>
        <h2>新增測試顧客</h2><form id="register">
            <label>姓名<input name="member_name" required></label>
            <label>Email<input name="email" type="email" required></label>
            <label>電話<input name="phone" required></label><button>新增顧客</button>
        </form><div id="addresses"></div></div>`);
    document.querySelector('#customer-select').onchange=run(async e=>{
        const id=Number(e.target.value);
        member=customers.some(c=>Number(c.member_id)===id)?id:null;
        await account();
    });
    document.querySelector('#register').onsubmit=run(async e=>{
        e.preventDefault();
        const button=e.target.querySelector('button');button.disabled=true;
        try{
            const r=await call('createMember',Object.fromEntries(new FormData(e.target)));
            member=Number(r.member_id);
            await account();
        }finally{button.disabled=false;}
    });
    if(member){
        const customer=customers.find(c=>Number(c.member_id)===member);
        const addresses=list(await call('getAddresses',member),'addresses');
        document.querySelector('#addresses').innerHTML=`
            <h2>${esc(customer.member_name)}的收件地址</h2>
            ${addresses.map(x=>`<p>${esc(x.recipient_name)} · ${esc(x.city+x.district+x.street_address)}</p>`).join('')||'<p>尚無地址，請在下方新增。</p>'}
            <form id="address">${[['recipient_name','收件人'],['phone','電話'],['postal_code','郵遞區號'],['city','縣市'],['district','行政區'],['street_address','地址']].map(([k,t])=>`<label>${t}<input name="${k}" required></label>`).join('')}
                <button>新增地址</button>
            </form>
            <button onclick="orders()">查看這位顧客的訂單</button>
            ${bag.length?'<button onclick="checkout()">返回結帳</button>':''}`;
        document.querySelector('#address').onsubmit=run(async e=>{
            e.preventDefault();
            await call('createAddress',member,{...Object.fromEntries(new FormData(e.target)),is_default:false});
            await account();
        });
    }
}
async function checkout(){if(!member){alert('請先從會員中心選擇顧客');return account()}let a=list(await call('getAddresses',member),'addresses');show(`<h1>結帳</h1><div class="panel"><form id="checkout"><label>收件地址<select name="address" required>${a.map(x=>`<option value="${+x.address_id}">${esc(x.recipient_name+' '+x.city+x.district+x.street_address)}</option>`).join('')}</select></label><p>${bag.map(x=>esc(x.name)+' × '+x.quantity).join('、')}</p><button ${a.length?'':'disabled'}>建立訂單</button></form><button onclick="account()">管理地址</button></div>`);document.querySelector('#checkout').onsubmit=run(async e=>{e.preventDefault();let b=e.target.querySelector('button');b.disabled=true;try{await call('createOrder',{member_id:member,address_id:+new FormData(e.target).get('address'),shipping_fee:60,items:bag.map(({variant_id,quantity})=>({variant_id,quantity}))});bag=[];persist();await orders()}finally{b.disabled=false}})}
const states={PENDING_PAYMENT:'待付款',PAID:'已付款',PREPARING:'備貨中',SHIPPED:'已出貨',DELIVERED:'已送達',CANCELLED:'已取消'};async function orders(){if(!member)return account();let os=list(await call('getMemberOrders',member,{limit:200}),'orders');show(`<h1>我的訂單</h1>${os.map(o=>`<div class="panel"><div class="row"><h3>訂單 #${+o.order_id}</h3><span>${esc(states[o.order_status]||o.order_status)}</span><b>${money(o.total_amount)}</b><button onclick="orderDetail(${+o.order_id})">訂單詳情</button></div></div>`).join('')||'尚無訂單'}`)}async function orderDetail(id){let o=await call('getOrder',id);o=o.order||o;if(o.member_id!=null&&o.member_id!=member)throw Error('會員不符');open(`<h2>訂單 #${id}</h2><p>${esc(states[o.order_status]||o.order_status)}</p>${(o.items||[]).map(i=>`<p>${esc(i.product_name||i.variant_id)} × ${+i.quantity}</p>`).join('')}<p>${money(o.total_amount)}</p><p>物流：${esc(o.shipment?.carrier||'尚未出貨')} ${esc(o.shipment?.tracking_number||'')}</p>${o.order_status==='PENDING_PAYMENT'?`<button onclick="pay(${id})">模擬付款</button> <button onclick="cancel(${id})">取消訂單</button>`:''}`)}async function pay(id){await call('mockPay',id,{success:true,payment_method:'MOCK_CARD'});modal.close();await orders()}async function cancel(id){if(confirm('確定取消？')){await call('cancelOrder',id);modal.close();await orders()}}
for(const k of ['catalog','detail','account','checkout','orders','orderDetail','pay','cancel'])window[k]=run(window[k]);load();window.catalog();

document.addEventListener('error',e=>{if(e.target.matches?.('img[data-category]'))e.target.outerHTML=art({category_id:Number(e.target.dataset.category)})},true);
