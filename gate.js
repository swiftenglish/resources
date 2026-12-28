/** PIN-unlock client for encrypted Swift English resource catalogue. */
(() => {
  'use strict';
  if(document.documentElement.dataset.startView!=='books'){location.replace('index.html');return;}
  document.documentElement.classList.add('swift-locked');
  // Match the PIN screen to the saved application theme, before the library mounts.
  try{
    const mode=JSON.parse(localStorage.getItem('swift.books.dark.v1'));
    const legacy=mode===null?JSON.parse(localStorage.getItem('swift.teacher.workspace.v3')):null;
    if(mode===true||(mode===null&&legacy?.dark===true))document.documentElement.dataset.theme='dark';
  }catch{}
  const style=document.createElement('style');
  style.textContent="\nhtml.swift-locked .workspace{visibility:hidden!important}\n#swift-gate{position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;overflow:auto;padding:clamp(16px,4vw,32px);background:var(--bg);font-family:Montserrat,Arial,sans-serif;color:var(--text);overscroll-behavior:contain}\n#swift-gate .panel{width:min(100%,400px);flex:none;margin:auto;box-sizing:border-box;background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:clamp(22px,6vw,36px);text-align:center}\n#swift-gate img{width:136px;height:60px;object-fit:contain;display:block;margin:0 auto 20px;background:#fff;border-radius:8px;padding:8px}\n#swift-gate h1{font:700 28px/1.2 Montserrat,Arial,sans-serif;letter-spacing:-.03em;margin:0 0 8px}\n#swift-gate p{color:var(--muted);font-size:13px;line-height:1.6;margin:0 0 24px}\n#swift-gate label{display:block;font-size:12px;font-weight:600;text-align:left;margin-bottom:8px}\n#swift-gate input{box-sizing:border-box;width:100%;height:52px;padding:10px 16px;border:1px solid var(--control-border);border-radius:8px;background:var(--surface);color:var(--text);font:600 24px/1 Montserrat,Arial,sans-serif;text-align:center;letter-spacing:.5em;caret-color:var(--accent)}\n#swift-gate button{width:100%;min-height:44px;margin-top:12px;border:1px solid transparent;border-radius:8px;padding:12px;background:var(--primary);color:var(--on-primary);font:600 13px/1.4 Montserrat,Arial,sans-serif;cursor:pointer}\n#swift-gate .pin-pad{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:12px}\n#swift-gate .pin-pad button{margin:0;min-height:48px;padding:10px 4px;background:var(--soft);color:var(--text);border-color:var(--control-border);font-size:20px;font-variant-numeric:tabular-nums}\n#swift-gate .pin-pad button:nth-child(10),#swift-gate .pin-pad button:last-child{font-size:12px}\n#swift-gate button:not(:disabled):hover{filter:brightness(.96)}\n#swift-gate input:focus-visible,#swift-gate button:focus-visible{outline:2px solid var(--focus);outline-offset:3px}\n#swift-gate button:disabled{opacity:.65;cursor:wait}\n#swift-gate small{font-size:11px;color:var(--muted);display:block;line-height:1.65;margin-top:16px}\n#swift-gate .message{min-height:20px;margin-top:10px;color:var(--error);font-size:13px;line-height:1.45}\n.swift-lock-button{background:var(--surface);border:1px solid var(--control-border);padding:9px 12px;color:var(--text);font-size:12px;font-weight:600;cursor:pointer}\n.swift-lock-button:hover{background:var(--soft)}\n@media(max-height:650px){#swift-gate .panel{padding:20px}#swift-gate img{height:48px;margin-bottom:12px}#swift-gate p{margin-bottom:16px}}\n";
  document.head.appendChild(style);
  const screen=document.createElement('section');
  screen.id='swift-gate';
  screen.setAttribute('role','dialog');screen.setAttribute('aria-modal','true');
  screen.setAttribute('aria-label','Staff PIN');
  screen.innerHTML='<div class="panel"><img src="logo.png" alt="Swift English School">'
    +'<h1>'+'Swift Books'+'</h1><p>Enter your four-digit staff PIN.</p>'
    +'<form id="swift-unlock"><label for="swift-password">Staff PIN</label>'
    +'<input id="swift-password" type="password" autocomplete="off" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required autofocus>'
    +'<div class="pin-pad" id="swift-pin-pad" aria-label="Numeric keypad"></div><button type="submit">Unlock</button><div class="message" role="status" aria-live="polite" id="swift-message"></div></form>'
    +'<small>Teaching materials remain in Google Drive. Original permissions still apply.</small></div>';
  document.body.appendChild(screen);
  const input=document.getElementById('swift-password');
  const form=document.getElementById('swift-unlock');
  const message=document.getElementById('swift-message');
  const submitButton=form.querySelector('button[type="submit"]');
  const pad=document.getElementById('swift-pin-pad');
  const pinValid=value=>/^[0-9]{4}$/.test(value);
  let busy=false;
  function autoUnlock(){
    input.value=input.value.replace(/[^0-9]/g,'').slice(0,4);
    if(pinValid(input.value)&&!busy)form.requestSubmit(submitButton);
  }
  for(const digit of ['1','2','3','4','5','6','7','8','9','Clear','0','Delete']){
    const b=document.createElement('button');b.type='button';b.textContent=digit;
    if(digit==='Delete')b.setAttribute('aria-label','Delete last digit');
    b.addEventListener('click',()=>{
      if(busy)return;
      input.value=digit==='Clear'?'':digit==='Delete'?input.value.slice(0,-1):(input.value+digit).slice(0,4);
      message.textContent='';autoUnlock();
    });
    pad.appendChild(b);
  }
  input.addEventListener('input',autoUnlock);
  input.focus();
  const decode=b64=>Uint8Array.from(atob(b64),char=>char.charCodeAt(0));
  const CATALOGUE_FILES=['protected.json','catalogue-supplement.json','catalogue-supplement-2.json','catalogue-supplement-3.json'];
  const encryptedRequests=new Map();
  function fetchEncrypted(name){
    if(encryptedRequests.has(name))return encryptedRequests.get(name);
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),15000);
    const request=fetch(name,{cache:'no-store',signal:controller.signal}).then(r=>{
      if(!r.ok)throw Error('Encrypted catalogue unavailable. Contact the portal administrator.');
      return r.json();
    }).catch(()=>{
      encryptedRequests.delete(name);
      throw Error('Encrypted catalogue unavailable. Check your connection and try again.');
    }).finally(()=>clearTimeout(timer));
    encryptedRequests.set(name,request);
    return request;
  }
  function payloads(){return Promise.all(CATALOGUE_FILES.map(fetchEncrypted))}
  // Client-side defence in depth while the public encrypted catalogue is being rebuilt.
  // Only SHA-256 hashes are published here; raw resource IDs remain in the private repository.
  const VERIFIED_DRIVE_HASHES=new Set([
    '012722fd455c77e9c59ba0824b26a9d2055ead8ddcf34c6af241ece490f521c9',
    '0a104c8d01d32e4d25e63bba082d66131e3d5168d8a517bb68f2ec0029e7aaf5',
    'badbe6276f75b8b6758b39923d85c21ef23bc1b67ea3e170855e19c9be78f98b',
    '28a5a1ffad12284de8683aafeec699782c674f86f0777b94c2e86778d296a50a',
    'cc75fb5965b1db9e3efdbb2d7d306df85d9a5fde196baa984a9127896a0ea0aa',
    'befaeee2ab5dee8d79b025923715cd011d85914385588494763d347900c1669c',
    '20f7ed5cd5e2fcf43456b6800a3f7d8527123a19e206f46abe9afac8309c4ea8',
    '4a2a5ad9248b2ed24e32ca5c662f55e197b58423f7d9465288214fa22dca0d05',
    '9b5f5930326e91ee7b128b7f0e0b720c02adf733d0ebf6450d487b7f4a2dfff3',
    'ef2cf7731df54e7af61502bc5e49899c79882cbbf542d73ee88a5070e3c897a6',
    'a9848d824a81c848f0614687f423a46116b568c0725c71dd4ade87cbdf8dc34c',
    'd462dc284c7057ef0b32caf0b60b8b5bb695bd1453373135b8cc5711f6476d4d',
    '7defc14fcdfd8ec28c4078d922f46051462b59b6483b17db88394c838b088c2d',
    '669d9b8ceda3bcc257bf30ff1ef19957a2fdeb65ee85d86ead382afeda16cbd9',
    '2566c22ecd70ae8651b51ab3f3e9e848d826917dd2eebfed47f553792cfe9e91',
    '06d5a630963a5f39d8faa1c6fe59c5e9814584b2c46e94d8a7ad0af78a3fbf40',
    '84f6f3a3ef373b9517bf81209df1756483a1e2d3b9064b71cd28aff4a0deb55d',
    '76778aa5ef80716b06cfcb4110a694e88f052ac04e31894b9c0bfe6867882abe',
    'edb3cdb39ac3c14052832f10f7aec1b7337791f8af6f0287b44a552aaf22e05c',
    'a75d3600497deab23dad00f3920d8b738907ba1eeea10359936471d6d0213cfd',
    '93d7ac5a7aeedbefff5ed754c82f6061fe2a8348cc9f43753ef273b80bbc8e60',
    '55852302e514537c0f2ba06c2c6cbdcc5fd06a3f61bdcf4225d54ead2bbf3287',
    'bb2b7662c0aede31c84ced9457443ca7849614d277db9c9d968fdcc2b517deaf',
    '0c2eb67c309b62dc17f55ff4a14d084545440d741e997fc3721d3be6603c3236',
    '8a0c6efdcb7ab9771be32d26bb8fa342f0d55126c2192c01f527f3fadb2d4ced',
    '36b08e15e28a682f9fd80cfb777efa57c61d3e058e4356746d3342b5f468ca1d',
    'f336a2f63b106c3db9a3e6c277ded1125cd7917d242992f9b696610b0108ec59',
    '1eb1bec0880efd0db46b64254787e6f08c73c8a12d18a45fe34041450be0a3dc',
    'ba6213a68a20dbc2ab2f3ef1cfa0307d8b3fa13954a074e2200b587e1f5357fe',
    '7e745101d704d6fdf6e19f9b783347e7d54090ceb377effd206fe043f3a23a8e',
    'f799a24d6b25342fb6a144cf05522d324554e246b037b1ca483876b1ae984c8c',
    '018bae5e69597997904103237652de198ad1d24e22981a84e074ad8121bf7bf2',
    'd63d572cd1d57326b034e208e8f30060ff87b091862aa56416143ec1d22c57d8',
    '841038867c1e5d86a3bd19b86375a3176d4460ab949f24b07f71ca4eb91c329f',
    '138b964262ea0c0b0de437982571df50b6c31dfa29022f336fab9bc595193804',
    '0b46ccd4d5b0e7cb507b89c39d7aeffbf1bf8a84e9c3b1f9590ae4aeb77eca9c',
    'c01819834718052808e2a8a6fed9b7c0100c2247c7423c0d646305500736e44b',
    'c3c383d0dacdf1672cd3faf3c5d908f01b7924fa6aed79934836855ac00384bd',
    '1d131c0589c875faf15d41e377d4233f9e098f747f7b9373803f38b372de199c',
    '5f5e5f09ee4d216dd1b9036180effd775da825e64f5c83479354b3b7404454e2',
    '92acc3a90b3c5dcc489f4bd48fe897da7d915956c317767d9018c3f7adb4c04d',
    '8ebae4a5acbb9fd94874b3ef26888610dc4cfb63c343e7218f03eafd90d40a9a',
    '614cd141e67fbfe1aa96b2ed2f25eeaff553cbd106cdcd098eeb7f5d947e4878',
    'cb773f312a4ec99d13fa6bff50e41a111e98e2ea9ce1b9f7c50fc1f973d40300',
    '56455f81c7e8dda40da162fde060a4840074140b8f38d6b8dbd25907e6ec2b31',
    'cecefae0c503b4069ea296e9873dc33c06f1c5bd07782849edf3310d03e040b3',
    '402db65a38be141ffd29147195e3ac4361b67b9d06d12113f2d146365fbb12dc',
    '9cd7e3b26431cab2059b3ad282b5da571df0c03c8ead09101d8819534d3d905b',
    'e7f2cda0e674079c471147daa5032e813a6e4c5ec9d809b352169239dc80062d',
    '44619931c2981297cf1dcaaae213eb52502dd1f25558a8bf67f80e276fbfa2c1',
    '902dc1bd18d61c9e0c584e5b4077577cbbc324e6067321c1e32ca1726fc7b436',
    '26cf36d5d177ddd3ceab9a5c35a884546da2d86b024f0a7a20dff65641add76e',
    '24e14eea87837fa9d6ce745335f4a233f378fd93fe266edabecb300a1fc88ea5',
    'f6e14fa468930d5242d77577aa0958d59df2a727882230aa6ffb60c559701035',
    '6c462621c4e49ad8e65030261eeed2e3654f0bdfb2cbe5688c40abf1c3cc0aa9',
    'c9c2008b8cf75798722481ceddad3f6ae94752260884b726236a95bb7e6e7570',
    '7da86f93a40e24426ea084fd831b1ed97140ff1cfeb52c3a144c9622fd122e8a',
    'dc8daa5f5217fde984563ade882363b1d8ed1323bdd46e4108c4e02f8651df60',
    '8e03f35f8d71de1749b81810a2c8dd8b33404cff33f84ebd0eb43af012ad59e6',
    '7eb81fa3d90534b8fad4a2076e530c03701909c4d68e4f76396af5ba5d9733c2',
    'f3725abb8f68e40b733502942b1c053de0cbcf6626129e7591f9711572e2023e',
    'a03242808d10d9451bcda395ca6d6a2808fc24a4a5e6129b51d00841c7393e8c',
    '5e7a5eb284d2b77b3ae3ddbce8b31e4b8470dcc83cbf46769c929bad96ace882',
    '482d8f83e8912fc803b91085e477d4318bf74cc04f4870092bc120ff2d71a83e',
    '0df150509b3ba276a688687e4ca959425574baae8009aa7c2a5a3e8c2b9b1a63',
    'c28b72b146ee644832fc45fe1f884cdb7fad4f14c9bbf039d5b887050ced445c',
    '6442dcde83745c3597fab4eb94cc05bfa6e732df989433e1103d786c28945bad',
    'c4bb39644d88a15d5c1198c2ea029b7ed815f49f25c107b6a167088c9aa00b29',
    '9ad050ddbf2713ef55882f1a2e89c94243f4723b18db5df52709137edb5c5a47',
    'd7f9c222fd2db3df88f7c3e5cde6630602a831c6c989ea3b5509eff2135e18f8',
    '8789721d4a8239feaa29340a75780e8225ee17df439ce64d2500c6e9657bd382',
    '9b3ae9c52e89e37465641019422b6e44a3fb529e25b7133bc96ccbc6add73db1',
    'aa1e9baf212418aa97c8d4db33650c81796952f3bccacb327639e59e6d4ae22b',
    'cd4b6f622e8f7efff31de565bbd9d2d961e62479c536fc4386de56f9a158705b',
    'f3cce83c4124a1018edcd8b8961ef413ac0110f227e3814b034a96a02bf2ee77',
    '27766be8a762bc3983c600ad14bcb2827b44e5443d0c5721b266bb953c9316c9',
    'e7997019fd0301a378e1301ea5a63b3de762c85786b0a0406f83fff1286e7e8a',
    '373db9625679cc9d6edeebc0514d37cd80cf33ab7b967b4554664a46f1a0dc98',
    '76778aa5ef80716b06cfcb4110a694e88f052ac04e31894b9c0bfe6867882abe',
    'edb3cdb39ac3c14052832f10f7aec1b7337791f8af6f0287b44a552aaf22e05c',
    '3475616327cffcd0e77a40112cd8dae0c6b2330e9996e8252a8e045461bb1a46',
    'a75d3600497deab23dad00f3920d8b738907ba1eeea10359936471d6d0213cfd',
    '421d120f2ebdeb00dd356f7845547a1d00892363ac5850ed3dceaa8af9340039',
    '84f6f3a3ef373b9517bf81209df1756483a1e2d3b9064b71cd28aff4a0deb55d',
    '9e1322986c39f0c2ace4885b39911ef8edce477f6cc9ff05a43ca6657b66dc06',
    '402db65a38be141ffd29147195e3ac4361b67b9d06d12113f2d146365fbb12dc',
    '9ad050ddbf2713ef55882f1a2e89c94243f4723b18db5df52709137edb5c5a47',
    '5e7a5eb284d2b77b3ae3ddbce8b31e4b8470dcc83cbf46769c929bad96ace882',
    '53fc7a3478f1408e8341df4d26d9799aea343995f840adcfe7c6e49b4c6994ea',
    '67f1ce91f767f9de2ea5a42d005516198efdbedc3a39b883cc7ec8a15fc8ae76',
    '7e745101d704d6fdf6e19f9b783347e7d54090ceb377effd206fe043f3a23a8e',
    'f799a24d6b25342fb6a144cf05522d324554e246b037b1ca483876b1ae984c8c',
    '669d9b8ceda3bcc257bf30ff1ef19957a2fdeb65ee85d86ead382afeda16cbd9',
    '479ca90ca924bab8a1a7ab616bc83c10d9580125c138d41eb62ed6fecbf483ea',
    '8100e79e81f9e8474699a5db8f4b5cfc2e6925b41f40034972d4b039d78e4c82',
    '46df7e8fb15afc16fd00c99c1148520cfaea706b16490f1fd3dd8eff4aaccf2d',
    'b9bd008a34860f554fe48a0b674d63d19bc0faf51cbb58e4e36137f36fcd8765',
    '0e390ea6e90f90f6de571d05da7f99d38750ef34ecc4ed99d433681b3b9490a5',
    'b39f309f9a1a091615c7fb6ef4cd6dbe863e6a3622877b601c34147aab1280c3',
    'c4f89dc70de8d8615e620d252d20847dcea51409027af1c430175cb9e5712271',
    'e48043478fe3bb51d3f4a8e2854b48adc1c7908021fa637309d17b9a07d4a943',
    'd48c38f346ed062403fa78cd136bbb272d1b5f5dbd226f7166593a7d4ecba237',
    '7076bf9256e4efc2395a850836468670cc5227cfd6e668f0296ffab1a7dbdfe8',
    'f97531328c27b5ca604e61b2c26f99ffcb19aa627f24fae488b3ebfb578eda7a',
    'd462dc284c7057ef0b32caf0b60b8b5bb695bd1453373135b8cc5711f6476d4d',
    '32a355bd692fe6fd1336d63275295e8f17585eeb892d862ffa80f004f4ad55bc',
    'ba6213a68a20dbc2ab2f3ef1cfa0307d8b3fa13954a074e2200b587e1f5357fe',
    '8e03f35f8d71de1749b81810a2c8dd8b33404cff33f84ebd0eb43af012ad59e6',
    '7eb81fa3d90534b8fad4a2076e530c03701909c4d68e4f76396af5ba5d9733c2',
    'dd2c953e4e0b23295b487a97cd0e3965634ba5989e1cb0be69781ef28f1b5f69',
    '30c08f18f6cc8ba34d7a311ecacf8e74eae7ab939cc3214b0993b48851001066',
    '0531b49fad85756368e14c55210211620767b0e81c49a576932701e89a86c9aa',
    '3d6e29d6cdc99cc364250aa6a8a05ff611c6aa76f688fea8e76ced9e052cd6ae',
    'bb2b7662c0aede31c84ced9457443ca7849614d277db9c9d968fdcc2b517deaf',
    '73c0220df2c25b6c65a9615d82b62be6fa0bd6c7a46eea4280d168d0a05f922f',
    'f13332ce40e661790266843446f003f0c753244b1b5737f25c1a1906ced22458',
    '4279e6d42bd493ce666093d3a235dc6a11ad17c1f5163490c95579c5445a4d33',
    '32734499493007454d96eafd325a26f75bdd160b08deeec9db2d2f5f5898df1c',
    '13993112295fd07c3255233bcdf8e3e8251c79c1b2518e343302780c0a518da1',
    'a670bbbc062f6781ddf2c67a55a252919e0cd9ab0795ec6ec7b302f480461846',
    '706f7f27777ed2d1e8c93f5f08be5033fd6e08402ec252aca04498f748c7308e',
    'd5664c3d315ee88277b65d9ca1af2b20ca8ba322ef3baed79e7e1600a33c8685',
    'c18b5fb89e645a207a4741f8ae3c3eba62ac421537dcf2a842d6b420ff1d19b6',
    'c3c383d0dacdf1672cd3faf3c5d908f01b7924fa6aed79934836855ac00384bd',
    '74895718550896bbb4f66b237c12f93e949b207201cb820275bdbfe9015ab4b3',
    '44619931c2981297cf1dcaaae213eb52502dd1f25558a8bf67f80e276fbfa2c1',
    '24e14eea87837fa9d6ce745335f4a233f378fd93fe266edabecb300a1fc88ea5',
    'c7158a1bb1009e94aba77fc9dd52c730aeb98596e7151b2e9ba59a34ba20b543',
    'cb773f312a4ec99d13fa6bff50e41a111e98e2ea9ce1b9f7c50fc1f973d40300',
    '92acc3a90b3c5dcc489f4bd48fe897da7d915956c317767d9018c3f7adb4c04d',
    '36b08e15e28a682f9fd80cfb777efa57c61d3e058e4356746d3342b5f468ca1d',
    'a17b223ea393e5b952beb1f8c5256efa60df829dcc1de2215aff29b5662ff6ba',
    'd1c25aa3992c49c79689cb2f6c18898a8c3b052ccc456018ddeb0d98e22cb171',
    '14216678eb7fa4fbd25dbf3b618807ebd0903bc9d8d3017825c3d7a08a5e02af',
    'ae8671fe4439b949473489acbfba4c696fda5d696bd4e7bbeb066de14abb1dc0',
    '5f18c11385b9c1f4608ee8a5fa8db0378c234cff33f2fcdfba80f3de42f971e7',
    'af2aa9c7ab222bcb469fc74be8a84829b53ede1248c5acd15faae8a83ca529d6',
    'e31d6e44741fcfe7cb1aaf22cb804b2496e0a7e9777ab0e4221afec86f1dc441',
    'ab2b903b7bc1ba6251140136db08ae3e691bacf683dc5e0f6d8649b582fb0cdb',
    'c47aae5dd4a0c2ce42bc8ad21344800796a9d5ae6c279e66971f85cafd75b58c',
    '70289e62e73528f7e663a89afb342ea09286701f39567f1cd8e940b88e5d8587',
    'dbe670ad7756816cf8e278017f4a9b43eeff2a01156b1546e2614b32b0abd7a4',
    'f0bbffdda40ef83ef3851e5b48fe63c0606626787d223c147552e555797bd75f',
    'ec2a68cdb5e78b2dcd3b7d9407fd6653d19eeeb4ef5a7db2e19130e37f991071',
    'ec8164c502a8e4bd9845b4f0fd16abb7ad366e9b64a4111028fb3569c93de9e7',
    '5ffcd1c72bacb1f8662bb053aa4a73d1a7b8a8cb331636fcbe44aa7ddb7093b8',
    'e1e05a01f9d1418a67a481b8559898a70befe6da0f8db75065bdaeadc1b1513a',
    '84bd49aa0daaaf86eb60376849e51ea3cff9f4a286a72bf641a373470c309170',
    '24a4e095b22e9106ca760f717332f0844ad3171d4f199805b081c2fd484e8395',
    'cf9bb210cc6851767501e2d97b3463f9fe1fb42e82e30345f366a1b28531ea2f',
    '373db9625679cc9d6edeebc0514d37cd80cf33ab7b967b4554664a46f1a0dc98',
    'a81720496a058f9d34edbb9673da59868c41a277c56f6534f7b7c25b18328bfa',
    '481e5309953f34717f0bf3c2a631205382e32cddbe6d32d18ac3e3336cb59687',
    'b100dc12b1c6f45f21c74d5cb4c9d7b80ae7a915384c218688376e56f186888a',
    '2a1e5387d3950d5bf13baa4cd88f7f57886cbc7e7f27bee59398a31810e355da',
    '9a18a8cda849477510980b696ab3a70798149b765697c75b6b04d9179496ef48',
    'cce564f9e815f99c3fe792a8e554217c769420f1f6050a15c2988bcbd2eac34a',
    'cc8be666883aac5b839b0063a345b0475faf973a3594908aab55ed7f5da094e9',
    '573415912a4b266543a954576106ac8a99e841844b120ea0c1fb46d20aeba2b1',
    'ba8f5542bdd87c55aa5038171c5330c5f9a2f89b444e0b7b9b2dfa64ccd39ed5',
    '150024eab7f7157bb327b0d8d1675bebf01d673d511422206e1ba4866190f8f5',
    '792ae83d1fe562f60faeab8542a160707e7c12640fcbbca98001fe347aac0828',
    '39cabaf6fe0b7d3ae78849d618be500e49ee7d0896283babae0edf05a9be9b36',
    '979a61f0cd993ca5314c34a9648c80af014891dde0db3054e46449cd2a760d1a',
    'bb8bf8216b2e861434f73c58dc5331242acdd483a81d086c8e2d05524ac70050',
    '6b1d2e896af5a30a5b16fd62f22f61c30e417a38fdf98cddf9e3980be26b33a6',
    '1aad4cceece1600018f345913176f536f6e8acdce91e133f8ecf6099b0ef1cdc',
    '08398568594ea7cab75ab83521c7d3d89d408d71620edfb7712cbc2eae859e07'
  ]);
  async function verifiedDriveUrl(url){
    try{
      const parsed=new URL(url);
      if(parsed.protocol!=='https:'||!['drive.google.com','docs.google.com'].includes(parsed.hostname))return false;
      const match=parsed.pathname.match(/^\/(?:drive\/folders|file\/d|document\/d|spreadsheets\/d|presentation\/d)\/([A-Za-z0-9_-]+)(?:\/|$)/);
      if(!match)return false;
      const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(match[1]));
      const hash=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
      return VERIFIED_DRIVE_HASHES.has(hash);
    }catch(e){return false}
  }
  async function keepVerifiedOnly(catalogue){
    const rows=await Promise.all(catalogue.map(async resource=>{
      if(!await verifiedDriveUrl(resource.url))return null;
      const children=Array.isArray(resource.children)?resource.children:[];
      const checks=await Promise.all(children.map(child=>verifiedDriveUrl(child.url)));
      return {...resource,children:children.filter((_,i)=>checks[i])};
    }));
    const approved=rows.filter(Boolean);
    if(approved.length===0)throw Error('No verified teacher-owned resources available. Contact the administrator.');
    return approved;
  }
  async function decryptCatalogue(p,password){
    if(!crypto.subtle)throw Error('HTTPS is required to unlock the portal.');
    if(p.version!==1||p.iterations<200000)throw Error('Invalid encrypted catalogue format.');
    const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);
    const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:decode(p.salt),iterations:p.iterations,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['decrypt']);
    const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(p.iv)},key,decode(p.ciphertext));
    const data=JSON.parse(new TextDecoder().decode(bytes));
    if(Array.isArray(data)&&data.every(x=>x&&typeof x.title==='string'&&typeof x.url==='string'))return data;
    if(data&&data.version===1&&Array.isArray(data.rows)){
      const rows=data.rows.map(r=>Array.isArray(r)?{id:r[0],title:r[1],url:r[2]==='Audio'?`https://drive.google.com/drive/folders/${r[0]}`:`https://drive.google.com/file/d/${r[0]}/view`,level:String(r[1]).slice(0,2),kind:r[2]}:r);
      if(!rows.every(x=>x&&typeof x.id==='string'&&typeof x.title==='string'&&typeof x.url==='string'&&typeof x.level==='string'&&typeof x.kind==='string'))throw Error('Invalid encrypted catalogue supplement.');
      return {version:1,rows};
    }
    throw Error('Invalid decrypted catalogue.');
  }
  async function unlock(password){
    const [main,...supplements]=await payloads();
    const base=await decryptCatalogue(main,password);
    const extras=await Promise.all(supplements.map(p=>decryptCatalogue(p,password)));
    const additions=extras.flatMap(extra=>Array.isArray(extra)?extra:extra.rows);
    if(!Array.isArray(additions))throw Error('Invalid encrypted catalogue supplement.');
    const managed=row=>['A2','B1','B2','C1','C2'].includes(String(row.level||'').toUpperCase())&&/(compact|complete|trainer|ready\s+for\s+c2)/i.test(String(row.title||''));
    const merged=new Map(base.filter(row=>!managed(row)).map(row=>[String(row.id),row]));
    for(const row of additions)merged.set(String(row.id),row);
    return keepVerifiedOnly([...merged.values()]);
  }
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(busy||!pinValid(input.value))return;
    busy=true;const button=submitButton;
    button.disabled=true;input.disabled=true;pad.querySelectorAll('button').forEach(b=>b.disabled=true);
    message.textContent='Checking PIN…';
    try{
      window.SWIFT_CATALOGUE=await unlock(input.value);
      input.value='';
      const app=document.createElement('script');
      app.src='books.js?v=20261228-classroom-audio';
      app.onerror=()=>{message.textContent='Unable to load portal. Reload the page.';};
      app.onload=()=>{
        document.documentElement.classList.remove('swift-locked');screen.remove();
        const actions=document.querySelector('.topbar-actions');
        if(actions){
          const lock=document.createElement('button');lock.type='button';lock.className='swift-lock-button';
          lock.textContent='Lock';lock.title='Lock teacher portal on this device';
          lock.addEventListener('click',()=>location.reload());actions.appendChild(lock);
        }
      };
      document.body.appendChild(app);
    }catch(error){
      message.textContent=/Encrypted catalogue|HTTPS|Invalid encrypted|Invalid decrypted|No verified teacher-owned/.test(error.message)
        ? error.message : 'Incorrect PIN. Please try again.';
      busy=false;input.value='';input.disabled=false;button.disabled=false;pad.querySelectorAll('button').forEach(b=>b.disabled=false);input.focus();
    }
  });
  // Fetch only the public encrypted bytes while the user enters the PIN.
  payloads().catch(()=>{});
})();
