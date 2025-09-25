(function(global){
  'use strict';
  if (!global.React || !global.ReactDOM) {
    console.error('[ContractorBot] React and ReactDOM UMD must be loaded before contractorbot.js');
    return;
  }
  var React = global.React, ReactDOM = global.ReactDOM;
  var h = React.createElement;

  // --- Data ---
  var BASE_PRICES = {
    roofing: { label: { fr: "Toiture (bardeau) / pi²", en: "Roofing (shingle) / sq.ft" }, unit: "pi²", low: 3.2, mid: 4.1, high: 5.2, minJob: 850 },
    reno:    { label: { fr: "Rénovation générale / h",   en: "General renovation / hr" },     unit: "heure", low: 55, mid: 68, high: 85, minJob: 300 },
    flooring:{ label: { fr: "Plancher flottant / pi²",    en: "Laminate flooring / sq.ft" },   unit: "pi²",   low: 2.0, mid: 2.8, high: 3.6, minJob: 450 },
    framing: { label: { fr: "Charpente (ossature) / pi²", en: "Framing / sq.ft" },             unit: "pi²",   low: 6.5, mid: 8.0, high: 10.0, minJob: 1200 }
  };
  var REGION_MULTIPLIER = { Cowansville:1.0, Granby:1.03, Sherbrooke:1.04, Montréal:1.12, Laval:1.1, "Québec":1.08, Autre:1.05 };
  var COMPLEXITY = { simple:1.0, standard:1.12, complexe:1.28 };
  var currency = function(n){ try { return n.toLocaleString(undefined,{style:'currency',currency:'CAD',maximumFractionDigits:0}); } catch(e){ return '$'+Math.round(n); } };

  // --- Visuals ---
  function Avatar(props){
    var size = props && props.size || 56;
    return h('svg',{width:size,height:size,viewBox:'0 0 128 128',fill:'none',xmlns:'http://www.w3.org/2000/svg',className:'shrink-0'},
      h('circle',{cx:64,cy:64,r:64,fill:'#F1F5F9'}),
      h('path',{d:'M32 98c0-14.912 13.431-27 32-27s32 12.088 32 27v6H32v-6z',fill:'#CBD5E1'}),
      h('circle',{cx:64,cy:60,r:22,fill:'#FFE4B5',stroke:'#E2B887'}),
      h('path',{d:'M42 64c4 6 12 10 22 10s18-4 22-10',stroke:'#E2B887',strokeWidth:2}),
      h('path',{d:'M38 58h52l-4-20c-1-5-6-9-11-9H53c-5 0-10 4-11 9l-4 20z',fill:'#FBBF24',stroke:'#B45309'}),
      h('path',{d:'M37 58h54',stroke:'#B45309'}),
      h('rect',{x:48,y:92,width:32,height:12,rx:6,fill:'#0EA5E9'})
    );
  }

  // --- Component ---
  function ContractorBot(props){
    var mode = (props && props.mode) || 'full';
    var useState = React.useState, useMemo = React.useMemo, useEffect = React.useEffect, useRef = React.useRef;

    var quickFR = [{k:'roofing',t:'Soumission toiture'},{k:'reno',t:'Rénovation cuisine'},{k:'flooring',t:'Plancher 800 pi²'},{k:'framing',t:'Charpente garage'}];
    var quickEN = [{k:'roofing',t:'Roofing quote'},{k:'reno',t:'Kitchen reno'},{k:'flooring',t:'Flooring 800 sq.ft'},{k:'framing',t:'Garage framing'}];

    var _useState = useState('fr'), lang = _useState[0], setLang = _useState[1];
    var _msgs = useState([{from:'bot',text:'Salut! 👋 Je suis l’assistant de soumission. Dis-moi ton projet (ex.: toiture 1200 pi² à Cowansville) et je te sors une estimation immédiate.',ts:Date.now()}]), messages=_msgs[0], setMessages=_msgs[1];
    var _input = useState(''), input=_input[0], setInput=_input[1];
    var _draft = useState({service:'roofing',area:1000,hours:16,quality:'mid',region:'Cowansville',complexity:'standard',notes:''}), draft=_draft[0], setDraft=_draft[1];
    var _lead = useState({name:'',phone:'',email:'',address:'',photos:''}), lead=_lead[0], setLead=_lead[1];
    var _quote = useState(null), quote=_quote[0], setQuote=_quote[1];
    var chatEndRef = useRef(null);

    var t = useMemo(function(){
      return ({
        fr:{title:'Assistant soumission – Construction',placeholder:'Écris ton projet…',estTitle:'Calculateur d’estimation',service:'Service',area:'Surface (pi²)',hours:'Heures estimées',quality:'Qualité / gamme',region:'Région',complexity:'Complexité',notes:'Notes (ex.: pente forte, dépose, accessibilité)',calc:'Calculer',leadTitle:'Coordonnées (pour recevoir le devis)',name:'Nom complet',phone:'Téléphone',email:'Email',address:'Adresse du chantier',photos:'Lien vers photos (Drive/Dropbox)',saveLead:'Envoyer le devis par email',print:'Imprimer / sauver en PDF',quick:quickFR},
        en:{title:'Construction – Quote Assistant',placeholder:'Describe your project…',estTitle:'Estimate Calculator',service:'Service',area:'Area (sq.ft)',hours:'Estimated hours',quality:'Material grade',region:'Region',complexity:'Complexity',notes:'Notes (pitch, tear-off, access)',calc:'Estimate',leadTitle:'Contact info (to receive quote)',name:'Full name',phone:'Phone',email:'Email',address:'Job address',photos:'Photos link (Drive/Dropbox)',saveLead:'Send quote by email',print:'Print / Save as PDF',quick:quickEN}
      })[lang];
    },[lang]);

    useEffect(function(){ if (chatEndRef.current) try{ chatEndRef.current.scrollIntoView({behavior:'smooth'});}catch(e){} },[messages]);

    function computeQuote(d){
      var svc = BASE_PRICES[d.service];
      var regionMul = REGION_MULTIPLIER[d.region] || 1.05;
      var complexityMul = COMPLEXITY[d.complexity] || 1.12;
      var qualityMul = d.quality === 'low' ? 0.9 : (d.quality === 'high' ? 1.2 : 1.0);
      var base = 0;
      if (d.service === 'reno') base = d.hours * svc[d.quality];
      else base = (d.area || 0) * (svc[d.quality] || svc.mid);
      var subtotal = Math.max(base * regionMul * complexityMul * qualityMul, svc.minJob);
      var tps = subtotal * 0.05;
      var tvq = subtotal * 0.09975;
      var total = subtotal + tps + tvq;
      return { subtotal:subtotal, tps:tps, tvq:tvq, total:total };
    }

    function pushUser(text){ setMessages(function(m){ return m.concat([{from:'user',text:text,ts:Date.now()}]); }); }
    function pushBot(text){ setMessages(function(m){ return m.concat([{from:'bot',text:text,ts:Date.now()}]); }); }

    function parseIntent(text){
      var msg = (text||'').toLowerCase();
      if (msg.indexOf('toiture')>=0 || msg.indexOf('roof')>=0) return 'roofing';
      if (msg.indexOf('plancher')>=0 || msg.indexOf('floor')>=0) return 'flooring';
      if (msg.indexOf('charpente')>=0 || msg.indexOf('framing')>=0) return 'framing';
      if (msg.indexOf('réno')>=0 || msg.indexOf('reno')>=0 || msg.indexOf('rénovation')>=0) return 'reno';
      return null;
    }

    function handleCalc(){
      var q = computeQuote(draft);
      setQuote(q);
      var label = BASE_PRICES[draft.service].label[lang];
      var summary = label + ': ' + (draft.service === 'reno' ? (draft.hours + ' h') : (draft.area + ' pi²')) + ' | ' + draft.quality + ' | ' + draft.region + ' | ' + draft.complexity;
      pushBot(lang==='fr'
        ? ('Estimation sommaire pour « '+summary+' » → Sous-total: '+currency(q.subtotal)+' | Total taxes: '+currency(q.tps+q.tvq)+' | Total: '+currency(q.total)+'\n\nNote: estimation indicative, à valider en visite.')
        : ('Quick estimate for “'+summary+'” → Subtotal: '+currency(q.subtotal)+' | Taxes: '+currency(q.tps+q.tvq)+' | Total: '+currency(q.total)+'\n\nNote: indicative estimate, site visit required.')
      );
    }

    function onSend(){
      var text = (input||'').trim();
      if (!text) return;
      pushUser(text);
      setInput('');
      var intent = parseIntent(text) || draft.service;
      var numMatch = text.match(/(\d{2,5})/);
      var regionMatch = Object.keys(REGION_MULTIPLIER).find(function(r){ return text.toLowerCase().indexOf(r.toLowerCase())>=0; });
      var next = Object.assign({}, draft);
      next.service = intent;
      if (intent==='reno' && numMatch) next.hours = parseInt(numMatch[1],10);
      if (intent!=='reno' && numMatch) next.area = parseInt(numMatch[1],10);
      if (regionMatch) next.region = regionMatch;
      setDraft(next);
      pushBot(lang==='fr'
        ? ('Parfait. Je prépare une estimation pour « '+intent+' ». Peux-tu confirmer la surface/heures et la région?')
        : ('Great. Preparing an estimate for “'+intent+'”. Can you confirm area/hours and region?')
      );
    }

    function printQuote(){
      var el = global.document && global.document.getElementById('printable-quote');
      if (!el) return;
      var w = global.open('', '_blank', 'width=900,height=1200');
      if (!w) return;
      w.document.write('<!doctype html><html><head><title>Devis</title><style>body{font-family:Inter,system-ui,Arial;padding:24px} .h1{font-size:22px;font-weight:700} .row{display:flex;gap:16px;margin:6px 0} .col{flex:1} .muted{color:#475569} .box{border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin-top:12px} .tot{font-size:18px;font-weight:700} .badge{display:inline-block;padding:4px 10px;border-radius:999px;background:#f1f5f9;margin-right:8px}</style></head><body>');
      w.document.write(el.innerHTML);
      w.document.write('</body></html>');
      w.document.close();
      try { w.focus(); w.print(); } catch(e){}
    }

    // --- Layout helpers ---
    function row(children, style){ return h('div', {style:Object.assign({display:'flex',gap:8},style||{})}, children); }
    function col(children, style){ return h('div', {style:Object.assign({display:'flex',flexDirection:'column',gap:8},style||{})}, children); }
    function btn(label, onClick, style){ return h('button',{onClick:onClick,style:Object.assign({padding:'8px 16px',borderRadius:12,border:'1px solid #e2e8f0',background:'#fff',cursor:'pointer'},style||{})}, label); }
    function input(props){ return h('input',Object.assign({style:{width:'100%',padding:'8px 12px',borderRadius:12,border:'1px solid #e2e8f0'}},props)); }
    function select(props, children){ return h('select',Object.assign({style:{width:'100%',padding:'8px 12px',borderRadius:12,border:'1px solid #e2e8f0',marginTop:4}},props), children); }
    function textarea(props){ return h('textarea',Object.assign({style:{width:'100%',padding:'8px 12px',borderRadius:12,border:'1px solid #e2e8f0'}},props)); }

    // --- Render ---
    return (
      h('div',{style:{minHeight:'100vh',background:'#f1f5f9',padding: (mode==='widget'?'8px':'24px'),color:'#0f172a'}},
        h('div',{style:{maxWidth:(mode==='widget'?'720px':'1100px'),margin:'0 auto'}},
          // Header
          row([
            row([ h(Avatar,{size:48}), col([
              h('div',{style:{fontSize:20,fontWeight:700}}, t.title),
              h('div',{style:{fontSize:12,color:'#64748b'}}, 'Cowansville · Sherbrooke · Granby · Québec')
            ]) ],{alignItems:'center',gap:12}),
            btn(lang==='fr'?'FR':'EN', function(){ setLang(function(l){ return l==='fr'?'en':'fr'; }); }, {background:'#fff'})
          ],{alignItems:'center',justifyContent:'space-between',marginBottom:16}),

          // Grid
          h('div',{style:{display:'grid',gridTemplateColumns:'1fr',gap:24}},
            // Chat
            h('div',{style:{border:'1px solid #e2e8f0',borderRadius:16,background:'#fff',boxShadow:'0 1px 2px rgba(0,0,0,0.03)',overflow:'hidden',display:'flex',flexDirection:'column',minHeight:560}},
              row([ h(Avatar,{size:28}), h('div',{style:{fontWeight:600}}, lang==='fr'?'Conseiller virtuel':'Virtual advisor') ],{padding:12,borderBottom:'1px solid #e2e8f0',background:'#f8fafc',alignItems:'center'}),
              h('div',{style:{flex:1,padding:16,overflow:'auto'}},
                messages.map(function(m,i){
                  return h('div',{key:i,style:{display:'flex',marginBottom:8,justifyContent:(m.from==='bot'?'flex-start':'flex-end')}},
                    (m.from==='bot'? h(Avatar,{size:24}) : null),
                    h('div',{style:{maxWidth:'85%',borderRadius:16,padding:'8px 12px',whiteSpace:'pre-wrap',lineHeight:1.5,marginLeft:(m.from==='bot'?8:0),background:(m.from==='bot'?'#f1f5f9':'#2563eb'),color:(m.from==='bot'?'#0f172a':'#fff')}},
                      m.text
                    )
                  );
                }),
                h('div',{ref:chatEndRef})
              ),
              h('div',{style:{padding:12,borderTop:'1px solid #e2e8f0'}},
                h('div',{style:{display:'flex',flexWrap:'wrap',gap:8,marginBottom:8}},
                  t.quick.map(function(q){ return btn(q.t, function(){ setInput(q.t); }, {fontSize:12,borderRadius:999,background:'#f1f5f9'}); })
                ),
                row([
                  input({value:input,placeholder:t.placeholder,onChange:function(e){ setInput(e.target.value); },onKeyDown:function(e){ if(e.key==='Enter') onSend(); }}),
                  btn(lang==='fr'?'Envoyer':'Send', onSend, {background:'#2563eb',color:'#fff',borderColor:'#2563eb'})
                ])
              )
            ),

            // Estimator + Lead
            h('div',{},
              // Estimator
              h('div',{style:{border:'1px solid #e2e8f0',borderRadius:16,background:'#fff',boxShadow:'0 1px 2px rgba(0,0,0,0.03)',padding:16,marginBottom:16}},
                h('div',{style:{fontWeight:600,marginBottom:12}}, t.estTitle),
                h('div',{style:{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}},
                  h('label',{}, t.service,
                    select({value:draft.service,onChange:function(e){ setDraft(Object.assign({},draft,{service:e.target.value})); }},
                      h('option',{value:'roofing'},'Toiture'),
                      h('option',{value:'reno'},'Rénovation (horaire)'),
                      h('option',{value:'flooring'},'Plancher'),
                      h('option',{value:'framing'},'Charpente')
                    )
                  ),
                  (draft.service==='reno'
                    ? h('label',{}, t.hours, input({type:'number',min:1,value:draft.hours,onChange:function(e){ setDraft(Object.assign({},draft,{hours:parseInt(e.target.value||'0',10)})); }}))
                    : h('label',{}, t.area,  input({type:'number',min:1,value:draft.area, onChange:function(e){ setDraft(Object.assign({},draft,{area:parseInt(e.target.value||'0',10)})); }}))
                  ),
                  h('label',{}, t.quality,
                    select({value:draft.quality,onChange:function(e){ setDraft(Object.assign({},draft,{quality:e.target.value})); }},
                      h('option',{value:'low'},'Économique'),
                      h('option',{value:'mid'},'Standard'),
                      h('option',{value:'high'},'Premium')
                    )
                  ),
                  h('label',{}, t.region,
                    select({value:draft.region,onChange:function(e){ setDraft(Object.assign({},draft,{region:e.target.value})); }},
                      Object.keys(REGION_MULTIPLIER).map(function(r){ return h('option',{key:r,value:r},r); })
                    )
                  ),
                  h('label',{style:{gridColumn:'1 / -1'}}, t.complexity,
                    select({value:draft.complexity,onChange:function(e){ setDraft(Object.assign({},draft,{complexity:e.target.value})); }},
                      h('option',{value:'simple'},'Simple'),
                      h('option',{value:'standard'},'Standard'),
                      h('option',{value:'complexe'},'Complexe')
                    )
                  ),
                  h('label',{style:{gridColumn:'1 / -1'}}, t.notes,
                    textarea({rows:3,value:draft.notes,onChange:function(e){ setDraft(Object.assign({},draft,{notes:e.target.value})); }})
                  )
                ),
                row([ btn(t.calc, handleCalc, {background:'#059669',color:'#fff',borderColor:'#059669'}), btn(t.print, printQuote, {background:'#0f172a',color:'#fff',borderColor:'#0f172a'}) ]),
                (quote ? h('div',{id:'printable-quote',style:{marginTop:16,border:'1px solid #e2e8f0',borderRadius:12,padding:12,background:'#f8fafc'}},
                  h('div',{style:{fontWeight:700,fontSize:22}}, lang==='fr'?'Devis sommaire':'Summary quote'),
                  h('div',{},
                    h('span',{style:{display:'inline-block',padding:'4px 10px',borderRadius:999,background:'#f1f5f9',marginRight:8}}, BASE_PRICES[draft.service].label[lang]),
                    h('span',{style:{display:'inline-block',padding:'4px 10px',borderRadius:999,background:'#f1f5f9',marginRight:8}}, (draft.service==='reno'?(draft.hours+' h'):(draft.area+' pi²'))),
                    h('span',{style:{display:'inline-block',padding:'4px 10px',borderRadius:999,background:'#f1f5f9',marginRight:8}}, draft.quality),
                    h('span',{style:{display:'inline-block',padding:'4px 10px',borderRadius:999,background:'#f1f5f9',marginRight:8}}, draft.region),
                    h('span',{style:{display:'inline-block',padding:'4px 10px',borderRadius:999,background:'#f1f5f9',marginRight:8}}, draft.complexity)
                  ),
                  (draft.notes ? h('div',{style:{border:'1px solid #e2e8f0',borderRadius:12,padding:16,marginTop:12}},
                    h('div',{style:{color:'#475569'}}, 'Notes'),
                    h('div',{}, draft.notes)
                  ) : null),
                  h('div',{style:{border:'1px solid #e2e8f0',borderRadius:12,padding:16,marginTop:12}},
                    row([ h('div',{},'Sous-total'), h('div',{style:{marginLeft:'auto'}}, currency(quote.subtotal)) ]),
                    row([ h('div',{},'TPS (5%)'), h('div',{style:{marginLeft:'auto'}}, currency(quote.tps)) ]),
                    row([ h('div',{},'TVQ (9.975%)'), h('div',{style:{marginLeft:'auto'}}, currency(quote.tvq)) ]),
                    row([ h('div',{style:{fontWeight:700}},'Total estimé'), h('div',{style:{marginLeft:'auto',fontWeight:700}}, currency(quote.total)) ])
                  ),
                  h('div',{style:{marginTop:8,color:'#475569'}}, lang==='fr'?'Estimation indicative, visite requise pour confirmer. Valide 7 jours.':'Indicative estimate, site visit required. Valid 7 days.')
                ) : null)
              ),

              // Lead
              h('div',{style:{border:'1px solid #e2e8f0',borderRadius:16,background:'#fff',boxShadow:'0 1px 2px rgba(0,0,0,0.03)',padding:16}},
                h('div',{style:{fontWeight:600,marginBottom:12}}, t.leadTitle),
                h('div',{style:{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}},
                  h('label',{}, t.name, input({value:lead.name,onChange:function(e){ setLead(Object.assign({},lead,{name:e.target.value})); }})),
                  h('label',{}, t.phone, input({value:lead.phone,onChange:function(e){ setLead(Object.assign({},lead,{phone:e.target.value})); }})),
                  h('label',{style:{gridColumn:'1 / -1'}}, t.email, input({value:lead.email,onChange:function(e){ setLead(Object.assign({},lead,{email:e.target.value})); }})),
                  h('label',{style:{gridColumn:'1 / -1'}}, t.address, input({value:lead.address,onChange:function(e){ setLead(Object.assign({},lead,{address:e.target.value})); }})),
                  h('label',{style:{gridColumn:'1 / -1'}}, t.photos, input({value:lead.photos,placeholder:'https://drive…',onChange:function(e){ setLead(Object.assign({},lead,{photos:e.target.value})); }}))
                ),
                row([
                  btn(t.saveLead, function(){
                    alert(lang==='fr' ? 'Devis envoyé (simulation). Branche un email/CRM pour le vrai envoi.' : 'Quote sent (demo). Connect email/CRM for real sending.');
                  }, {background:'#d97706',color:'#fff',borderColor:'#d97706'}),
                  btn(t.print, printQuote, {background:'#0f172a',color:'#fff',borderColor:'#0f172a'})
                ])
              )
            )
          )
        )
      )
    );
  }

  // --- Public API ---
  function mount(target, options){
    var el = (typeof target === 'string') ? document.querySelector(target) : target;
    if (!el) { console.error('[ContractorBot] mount target not found:', target); return null; }
    var root = ReactDOM.createRoot(el);
    root.render(h(ContractorBot, options||{}));
    return { unmount: function(){ try{ root.unmount(); }catch(e){} } };
  }

  global.ContractorBot = { Component: ContractorBot, mount: mount };

})(window);
