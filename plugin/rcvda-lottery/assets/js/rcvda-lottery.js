/*!
 * RCVDA Lottery — "30 Years of the National Lottery" funding dashboard.
 *
 * For every .rcvda-lottery container it fetches the grants aggregate from the
 * public open-data repo (jsDelivr, bundled fallback) and renders the dashboard
 * into the server-rendered scaffold. Chrome (text, panels, borders, dark mode)
 * is inherited from the active rcvda-base skin via its --wp--preset--color--*
 * tokens; colours are resolved to concrete values from the container's computed
 * style so SVG works cross-browser and tracks the estate's dark mode. The
 * good-cause and Tees-Valley colours come from the plugin CSS / rcvda-core
 * tokens. No external JavaScript libraries are used.
 */
(function () {
  "use strict";

  /* ---------- shared helpers ---------- */
  function esc(s){ return (s||"").replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];}); }
  function ensureTip(){ var t=document.querySelector('.rcvda-lottery-tip'); if(!t){ t=document.createElement('div'); t.className='rcvda-lottery-tip'; document.body.appendChild(t);} return t; }
  function niceMax(v){ if(v<=0) return 1; var p=Math.pow(10,Math.floor(Math.log10(v))); var f=v/p;
    var nf = f<=1?1:f<=1.25?1.25:f<=1.5?1.5:f<=2?2:f<=2.5?2.5:f<=3?3:f<=4?4:f<=5?5:f<=7.5?7.5:10; return nf*p; }
  function svgPoint(svg,e){ var r=svg.getBoundingClientRect(); var vb=svg.viewBox.baseVal;
    return {x:(e.clientX-r.left)/r.width*vb.width, y:(e.clientY-r.top)/r.height*vb.height}; }

  /* instances re-render on a theme change so SVG colours re-resolve */
  var INSTANCES=[];
  function reRenderAll(){ INSTANCES.forEach(function(fn){ try{ fn(); }catch(e){} }); }
  if('MutationObserver' in window){ new MutationObserver(reRenderAll).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','class']}); }
  if(window.matchMedia){ try{ window.matchMedia('(prefers-color-scheme:dark)').addEventListener('change',reRenderAll); }catch(e){} }

  /* ---------- data loading (jsDelivr live, bundled fallback) ---------- */
  function loadJSON(url){ if(!url) return Promise.reject(new Error('no url'));
    return fetch(url,{cache:"no-store"}).then(function(r){ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); }); }

  function boot(){
    var hosts=document.querySelectorAll('.rcvda-lottery');
    for(var i=0;i<hosts.length;i++){ (function(root){
      if(root.__lotInit) return; root.__lotInit=true;
      var SRC=root.getAttribute('data-src')||'', FB=root.getAttribute('data-fallback')||'';
      var kpis=root.querySelector('.j-kpis'); if(kpis) kpis.innerHTML='<div class="loading">Loading…</div>';
      loadJSON(SRC).catch(function(){ return loadJSON(FB); }).then(function(RAW){
        initDashboard(root, RAW);
      }).catch(function(){
        if(kpis) kpis.innerHTML='<div class="empty">The funding data could not be loaded.</div>';
      });
    })(hosts[i]); }
  }
  if(document.readyState==='loading'){ document.addEventListener('DOMContentLoaded',boot); } else { boot(); }

  /* ---------- one dashboard ---------- */
  function initDashboard(root, RAW){
    var $ = function(s){ return root.querySelector(s); };
    var $$ = function(s){ return root.querySelectorAll(s); };
    var cssv = function(v){ return getComputedStyle(root).getPropertyValue(v).trim(); };

    var THEMES = RAW.themes;
    var LAS = RAW.las;
    var RECS = RAW.recs;
    var FUNDERS = RAW.funders;
    var FUNDER_THEME = RAW.funderTheme;
    var ROWS = RAW.rows;              // [laIdx, themeIdx, year, amount, recIdx, funderIdx]
    var POP = RAW.pop;
    var FACT = RAW.factor;
    var POPYRS = RAW.popYears || [1995,2025];
    var TV_NAMES = ["Darlington","Hartlepool","Middlesbrough","Redcar and Cleveland","Stockton-on-Tees"];
    var TV_SET = new Set(LAS.map(function(n,i){return TV_NAMES.indexOf(n)>=0?i:-1;}).filter(function(i){return i>=0;}));
    var THEME_VARS = {"Community/NLCF":"--t-comm","Arts":"--t-arts","Heritage":"--t-herit","Millennium":"--t-mill","Sport":"--t-sport"};
    var themeColor = function(t){ return cssv(THEME_VARS[t]); };
    var funderShort = function(s){ return (s||"").split(" | ")[0]; };

    // Per-authority colours — DESIGN.md borough scale via rcvda-core --la-* tokens (5 TV boroughs)
    // + the NE authority scale via --ne-* plugin tokens (7 NECA members). Concrete hex fallbacks so
    // it still colours correctly where rcvda-core's tokens aren't present (e.g. a bare preview).
    var LA_COLOUR = {
      "Darlington":["--la-darlington","#900030"], "Hartlepool":["--la-hartlepool","#248000"],
      "Middlesbrough":["--la-middlesbrough","#EF8A00"], "Redcar and Cleveland":["--la-redcar-cleveland","#217887"],
      "Stockton-on-Tees":["--la-stockton","#1D8AD7"], "Newcastle upon Tyne":["--ne-newcastle","#4D5070"],
      "Gateshead":["--ne-gateshead","#0B5E96"], "North Tyneside":["--ne-ntyneside","#2A1E9C"],
      "South Tyneside":["--ne-styneside","#3596D0"], "Sunderland":["--ne-sunderland","#ED0039"],
      "Northumberland":["--ne-northumberland","#F9DD00"], "County Durham":["--ne-durham","#003D66"]
    };
    function laColour(name){ var e=LA_COLOUR[name]; if(!e) return cssv('--border-strong'); return cssv(e[0])||e[1]; }
    function _toRgb(c){ c=(c||"").trim();
      if(c.charAt(0)==='#'){ var h=c.slice(1); if(h.length===3) h=h.split('').map(function(x){return x+x;}).join(''); var n=parseInt(h,16); return [(n>>16)&255,(n>>8)&255,n&255]; }
      var m=c.match(/\d+(\.\d+)?/g); return m?m.slice(0,3).map(Number):[128,128,128]; }
    function _lum(rgb){ var a=rgb.map(function(v){v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);}); return .2126*a[0]+.7152*a[1]+.0722*a[2]; }
    function _con(a,b){ var L1=_lum(a),L2=_lum(b); return (Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05); }
    // pick the higher-contrast label colour for a given fill (AA-driven, works in both modes)
    function textOn(col){ var bg=_toRgb(col); return _con([0,0,0],bg)>=_con([255,255,255],bg)?'#000000':'#ffffff'; }
    var NECA_SET = new Set(LAS.map(function(_,i){return i;}).filter(function(i){return !TV_SET.has(i);}));

    var tip = ensureTip();

    var YMIN=Infinity, YMAX=-Infinity;
    for(var ri=0;ri<ROWS.length;ri++){ var yy=ROWS[ri][2]; if(yy){ if(yy<YMIN)YMIN=yy; if(yy>YMAX)YMAX=yy; } }

    var state = {
      area:"NE",
      themes:new Set(THEMES.map(function(_,i){return i;})),
      funders:new Set(FUNDERS.map(function(_,i){return i;})),
      yMin:YMIN, yMax:YMAX,
      metric:"amt",
      real:false,
      perHead:false,
      recLimit:25,
      sort:{key:"amt",dir:-1}
    };

    /* ---------- formatting ---------- */
    function fmtGBP(n){ var s = n<0?"-":""; n=Math.abs(n);
      if(n>=1e9) return s+"£"+(n/1e9).toFixed(2)+"bn";
      if(n>=1e6) return s+"£"+(n/1e6).toFixed(n>=1e8?0:1)+"m";
      if(n>=1e3) return s+"£"+Math.round(n/1e3)+"k";
      return s+"£"+Math.round(n); }
    function fmtGBPfull(n){ return "£"+Math.round(n).toLocaleString("en-GB"); }
    function fmtInt(n){ return Math.round(n).toLocaleString("en-GB"); }

    var rowAmt = function(r){ return state.real ? r[3]*(FACT[r[2]]||1) : r[3]; };
    function currentAreaLAs(){
      if(state.area==="NE") return LAS.map(function(_,i){return i;});
      if(state.area==="TV") return Array.from(TV_SET);
      if(state.area==="NECA") return Array.from(NECA_SET);
      return [state.area];
    }
    function personYears(laIdxs, y0, y1){
      var s=0; for(var k=0;k<laIdxs.length;k++){ var p=POP[laIdxs[k]]||{}; for(var y=y0;y<=y1;y++){ var v=p[y]; if(v!=null) s+=v; } } return s;
    }
    function popInYear(laIdxs, y){ var s=0; for(var k=0;k<laIdxs.length;k++){ var p=POP[laIdxs[k]]||{}; var v=p[y]; if(v!=null) s+=v; } return s; }
    function money(n){
      if(state.perHead){ var a=Math.abs(n);
        if(a<10) return (n<0?"-£":"£")+a.toFixed(2);
        if(a<1000) return (n<0?"-£":"£")+a.toFixed(0);
      }
      return fmtGBP(n);
    }
    var realNote = function(){ return state.real ? " (2025-26 £)" : ""; };

    /* ---------- filtering ---------- */
    function areaMatch(laIdx){
      if(state.area==="NE") return true;
      if(state.area==="TV") return TV_SET.has(laIdx);
      if(state.area==="NECA") return NECA_SET.has(laIdx);
      return laIdx===state.area;
    }
    function filtered(){
      var out=[];
      for(var i=0;i<ROWS.length;i++){ var r=ROWS[i];
        if(!state.themes.has(r[1])) continue;
        if(!state.funders.has(r[5])) continue;
        if(r[2]<state.yMin||r[2]>state.yMax) continue;
        if(!areaMatch(r[0])) continue;
        out.push(r);
      }
      return out;
    }
    function filteredNoYear(){
      var out=[];
      for(var i=0;i<ROWS.length;i++){ var r=ROWS[i];
        if(!state.themes.has(r[1])) continue;
        if(!state.funders.has(r[5])) continue;
        if(!areaMatch(r[0])) continue;
        out.push(r);
      }
      return out;
    }

    /* ---------- tooltip ---------- */
    function showTip(html,x,y){ tip.innerHTML=html; tip.style.opacity="1";
      var pad=14, px=x+pad, py=y+pad;
      var w=tip.offsetWidth,h=tip.offsetHeight;
      if(px+w>window.innerWidth-8) px=x-w-pad; if(py+h>window.innerHeight-8) py=y-h-pad;
      tip.style.left=px+"px"; tip.style.top=py+"px";
    }
    function hideTip(){ tip.style.opacity="0"; }

    /* ---------- KPI ---------- */
    function renderKPI(rows){
      var total=0,largest=0; var recSet=new Set();
      for(var i=0;i<rows.length;i++){ var a=rowAmt(rows[i]); total+=a; if(a>largest)largest=a; recSet.add(rows[i][4]); }
      var n=rows.length;
      var avg = n? total/n : 0;
      var neTotal=0;
      for(var j=0;j<ROWS.length;j++){ var r=ROWS[j]; if(state.themes.has(r[1])&&state.funders.has(r[5])&&r[2]>=state.yMin&&r[2]<=state.yMax){ neTotal+=rowAmt(r); } }
      var share = neTotal? (total/neTotal*100):0;
      var shareCard = state.area==="NE"
        ? '<div class="kpi"><div class="k-label">Distinct recipients</div><div class="k-val tnum">'+fmtInt(recSet.size)+'</div><div class="k-sub">organisations funded</div></div>'
        : '<div class="kpi"><div class="k-label">Share of NE spend</div><div class="k-val tnum">'+share.toFixed(1)+'<span class="u">%</span></div><div class="k-sub">'+fmtInt(recSet.size)+' recipients</div></div>';

      var totalCard;
      if(state.perHead){
        var py=personYears(currentAreaLAs(), Math.max(state.yMin,POPYRS[0]), Math.min(state.yMax,POPYRS[1]));
        var perYr = py? total/py : 0;
        totalCard='<div class="kpi"><div class="k-label">Awarded / resident / yr</div><div class="k-val tnum">'+money(perYr)+'</div><div class="k-sub">'+state.yMin+'–'+state.yMax+(state.real?" · 2025-26 £":"")+'</div></div>';
      } else {
        totalCard='<div class="kpi"><div class="k-label">Total awarded'+(state.real?" (real)":"")+'</div><div class="k-val tnum">'+money(total)+'</div><div class="k-sub">'+state.yMin+'–'+state.yMax+(state.real?" · 2025-26 £":"")+'</div></div>';
      }
      $('.j-kpis').innerHTML =
        totalCard+
        '<div class="kpi"><div class="k-label">Grants</div><div class="k-val tnum">'+fmtInt(n)+'</div><div class="k-sub">awards made</div></div>'+
        '<div class="kpi"><div class="k-label">Average grant'+(state.real?" (real)":"")+'</div><div class="k-val tnum">'+money(avg)+'</div><div class="k-sub">mean award</div></div>'+
        '<div class="kpi"><div class="k-label">Largest grant'+(state.real?" (real)":"")+'</div><div class="k-val tnum">'+money(largest)+'</div><div class="k-sub">single award</div></div>'+
        shareCard;
    }

    /* ---------- Theme bars ---------- */
    function renderThemeBars(rows){
      var agg = THEMES.map(function(){return {amt:0,cnt:0};});
      for(var i=0;i<rows.length;i++){ var r=rows[i]; agg[r[1]].amt+=rowAmt(r); agg[r[1]].cnt++; }
      var py = state.perHead? personYears(currentAreaLAs(), Math.max(state.yMin,POPYRS[0]), Math.min(state.yMax,POPYRS[1])) : 0;
      var shown = function(i){ return state.perHead? (py? agg[i].amt/py:0) : agg[i].amt; };
      var max = Math.max.apply(null,[1].concat(THEMES.map(function(_,i){return shown(i);})));
      var el=$('.j-themeBars'); el.innerHTML="";
      var order=THEMES.map(function(t,i){return i;}).sort(function(a,b){return shown(b)-shown(a);});
      var onlyThis = state.themes.size===1;
      order.forEach(function(i){
        var t=THEMES[i], a=agg[i]; var col=themeColor(t); var v=shown(i);
        var rowEl=document.createElement('div'); rowEl.className="barrow clickable";
        var pct = v/max*100;
        rowEl.innerHTML='<div class="bl-name"><span class="sw" style="background:'+col+'"></span><span class="nm" title="'+esc(t)+'">'+esc(t)+'</span></div>'+
          '<div class="bl-track"><div class="bl-fill" style="width:'+pct+'%;background:'+col+'"></div>'+
          (a.cnt?'<span class="bl-cnt">'+fmtInt(a.cnt)+'</span>':"")+
          '<span class="bl-val">'+money(v)+'</span></div>';
        rowEl.addEventListener('click',function(){
          if(onlyThis && state.themes.has(i)){ state.themes=new Set(THEMES.map(function(_,k){return k;})); }
          else { state.themes=new Set([i]); }
          syncThemeChips(); render();
        });
        rowEl.addEventListener('mousemove',function(e){ showTip('<div class="tt-h">'+esc(t)+'</div>'+money(v)+(state.perHead?" / resident":"")+realNote()+'<br>'+fmtInt(a.cnt)+' grants · avg '+fmtGBP(a.cnt?a.amt/a.cnt:0),e.clientX,e.clientY); });
        rowEl.addEventListener('mouseleave',hideTip);
        el.appendChild(rowEl);
      });
    }

    /* ---------- Funder bars ---------- */
    function renderFunderBars(rows){
      var agg = FUNDERS.map(function(){return {amt:0,cnt:0};});
      for(var i=0;i<rows.length;i++){ var r=rows[i]; agg[r[5]].amt+=rowAmt(r); agg[r[5]].cnt++; }
      var py = state.perHead? personYears(currentAreaLAs(), Math.max(state.yMin,POPYRS[0]), Math.min(state.yMax,POPYRS[1])) : 0;
      var shown = function(i){ return state.perHead? (py? agg[i].amt/py:0) : agg[i].amt; };
      var idxs = FUNDERS.map(function(_,i){return i;}).filter(function(i){return agg[i].cnt>0;}).sort(function(a,b){return shown(b)-shown(a);});
      var max = Math.max.apply(null,[1].concat(idxs.map(function(i){return shown(i);})));
      var el=$('.j-funderBars'); el.innerHTML="";
      if(!idxs.length){ el.innerHTML='<div class="empty">No grants match these filters.</div>'; return; }
      var onlyThis = state.funders.size===1;
      idxs.forEach(function(i){
        var a=agg[i]; var col=themeColor(THEMES[FUNDER_THEME[i]]); var v=shown(i);
        var nm=funderShort(FUNDERS[i]);
        var rowEl=document.createElement('div'); rowEl.className="barrow clickable";
        var pct=v/max*100;
        rowEl.innerHTML='<div class="bl-name"><span class="sw" style="background:'+col+'"></span><span class="nm" title="'+esc(FUNDERS[i])+'">'+esc(nm)+'</span></div>'+
          '<div class="bl-track"><div class="bl-fill" style="width:'+pct+'%;background:'+col+'"></div>'+
          '<span class="bl-cnt">'+fmtInt(a.cnt)+'</span><span class="bl-val">'+money(v)+'</span></div>';
        rowEl.addEventListener('click',function(){
          if(onlyThis && state.funders.has(i)){ state.funders=new Set(FUNDERS.map(function(_,k){return k;})); }
          else { state.funders=new Set([i]); }
          render();
        });
        rowEl.addEventListener('mousemove',function(e){ showTip('<div class="tt-h">'+esc(nm)+'</div><span style="color:var(--faint)">'+esc(THEMES[FUNDER_THEME[i]])+'</span><br>'+money(v)+(state.perHead?" / resident":"")+realNote()+'<br>'+fmtInt(a.cnt)+' grants · avg '+fmtGBP(a.cnt?a.amt/a.cnt:0),e.clientX,e.clientY); });
        rowEl.addEventListener('mouseleave',hideTip);
        el.appendChild(rowEl);
      });
    }

    /* ---------- LA bars ---------- */
    function renderLABars(rows){
      var agg = LAS.map(function(){return {amt:0,cnt:0};});
      for(var i=0;i<rows.length;i++){ var r=rows[i]; agg[r[0]].amt+=rowAmt(r); agg[r[0]].cnt++; }
      var y0=Math.max(state.yMin,POPYRS[0]), y1=Math.min(state.yMax,POPYRS[1]);
      var shown = function(i){ if(!state.perHead) return agg[i].amt; var py=personYears([i],y0,y1); return py? agg[i].amt/py:0; };
      var idxs = LAS.map(function(_,i){return i;}).filter(function(i){return agg[i].cnt>0;}).sort(function(a,b){return shown(b)-shown(a);});
      var max=Math.max.apply(null,[1].concat(idxs.map(function(i){return shown(i);})));
      var el=$('.j-laBars'); el.innerHTML="";
      if(!idxs.length){ el.innerHTML='<div class="empty">No grants match these filters.</div>'; return; }
      idxs.forEach(function(i){
        var a=agg[i]; var isTV=TV_SET.has(i); var v=shown(i);
        var focused = state.area===i;
        var col = laColour(LAS[i]);
        var rowEl=document.createElement('div'); rowEl.className="barrow clickable"+(isTV?" tv":"");
        rowEl.style.opacity = focused?"1":((typeof state.area==="number"&&!focused)?"0.5":"1");
        var pct=v/max*100;
        rowEl.innerHTML='<div class="bl-name">'+(isTV?'<span class="tvtag">TV</span>':'')+'<span class="nm" title="'+esc(LAS[i])+'">'+esc(LAS[i])+'</span></div>'+
          '<div class="bl-track"><div class="bl-fill" style="width:'+pct+'%;background:'+col+'"></div>'+
          '<span class="bl-cnt" style="color:'+textOn(col)+'">'+fmtInt(a.cnt)+'</span><span class="bl-val">'+money(v)+(state.perHead?'<span style="color:var(--muted);font-weight:400">/res</span>':'')+'</span></div>';
        rowEl.addEventListener('click',function(){
          if(state.area===i){ state.area="NE"; } else { state.area=i; }
          syncArea(); render();
        });
        rowEl.addEventListener('mousemove',function(e){
          showTip('<div class="tt-h">'+esc(LAS[i])+(isTV?' · Tees Valley':'')+'</div>'+(state.perHead?money(v)+" / resident / yr"+realNote()+"<br>"+fmtGBP(agg[i].amt)+" total"+realNote():fmtGBPfull(agg[i].amt)+realNote())+'<br>'+fmtInt(a.cnt)+' grants · avg '+fmtGBP(a.cnt?agg[i].amt/a.cnt:0),e.clientX,e.clientY);
        });
        rowEl.addEventListener('mouseleave',hideTip);
        el.appendChild(rowEl);
      });
    }

    /* ---------- Tees Valley vs NECA comparison ---------- */
    /* Always both groups, whatever the Area filter is (it IS the area comparison);
       respects theme / funder / year and the global Total / Per-resident basis.
       Combined-authority colours are correct here: TVCA navy vs North East MSA red.
       (state key stays "NECA" internally; the body renamed to North East MSA on 18/05/2026.) */
    function renderCompare(){
      var y0=Math.max(state.yMin,POPYRS[0]), y1=Math.min(state.yMax,POPYRS[1]);
      var tv={amt:0,cnt:0}, ne={amt:0,cnt:0};
      for(var i=0;i<ROWS.length;i++){ var r=ROWS[i];
        if(!state.themes.has(r[1])) continue; if(!state.funders.has(r[5])) continue;
        if(r[2]<state.yMin||r[2]>state.yMax) continue;
        if(TV_SET.has(r[0])){ tv.amt+=rowAmt(r); tv.cnt++; } else { ne.amt+=rowAmt(r); ne.cnt++; }
      }
      var totAll=tv.amt+ne.amt;
      var groups=[
        {label:"Tees Valley", col:cssv('--tv'), amt:tv.amt, cnt:tv.cnt, py:personYears(Array.from(TV_SET),y0,y1)},
        {label:"Rest of the North East (North East MSA)", col:cssv('--neca'), amt:ne.amt, cnt:ne.cnt, py:personYears(Array.from(NECA_SET),y0,y1)}
      ];
      groups.forEach(function(g){ g.shown = state.perHead ? (g.py? g.amt/g.py:0) : g.amt; g.share = totAll? g.amt/totAll*100:0; });
      var max=Math.max(1, groups[0].shown, groups[1].shown);
      var el=$('.j-compareBars'); el.innerHTML="";
      if(totAll<=0){ el.innerHTML='<div class="empty">No grants match these filters.</div>'; }
      groups.forEach(function(g){
        var pct=g.shown/max*100; var tcol=textOn(g.col);
        var rowEl=document.createElement('div'); rowEl.className="barrow compare";
        rowEl.innerHTML='<div class="bl-name"><span class="sw" style="background:'+g.col+'"></span><span class="nm" title="'+esc(g.label)+'">'+esc(g.label)+'</span></div>'+
          '<div class="bl-track"><div class="bl-fill" style="width:'+pct+'%;background:'+g.col+'"></div>'+
          '<span class="bl-cnt" style="color:'+tcol+'">'+fmtInt(g.cnt)+'</span><span class="bl-val">'+money(g.shown)+(state.perHead?'<span style="color:var(--muted);font-weight:400">/res</span>':'')+' · '+g.share.toFixed(1)+'%</span></div>';
        rowEl.addEventListener('mousemove',function(e){ showTip('<div class="tt-h">'+esc(g.label)+'</div>'+(state.perHead?money(g.shown)+" / resident / yr"+realNote()+"<br>"+fmtGBP(g.amt)+" total"+realNote():fmtGBPfull(g.amt)+realNote())+'<br>'+fmtInt(g.cnt)+' grants · '+g.share.toFixed(1)+'% of North East',e.clientX,e.clientY); });
        rowEl.addEventListener('mouseleave',hideTip);
        el.appendChild(rowEl);
      });
    }

    /* ---------- Trend stacked area ---------- */
    function renderTrend(rows){
      var years=[]; for(var y=state.yMin;y<=state.yMax;y++) years.push(y);
      var activeThemes = THEMES.map(function(_,i){return i;}).filter(function(i){return state.themes.has(i);});
      var byYear = new Map(years.map(function(y){return [y, THEMES.map(function(){return {amt:0,cnt:0};})];}));
      for(var i=0;i<rows.length;i++){ var r=rows[i]; var yc=byYear.get(r[2]); if(yc){ yc[r[1]].amt+=rowAmt(r); yc[r[1]].cnt++; } }
      var metric=state.metric;
      var svg=$('.j-trendSvg');
      var W=1000,H=340, m={t:16,r:16,b:34,l:64};
      var iw=W-m.l-m.r, ih=H-m.t-m.b;
      var areaLAs=currentAreaLAs();
      var ph = state.perHead && metric==="amt";
      var maxV=0;
      var stacks=years.map(function(yr){ var s=0; var parts=[]; var pop= ph? popInYear(areaLAs,yr):0;
        activeThemes.forEach(function(ti){ var v=byYear.get(yr)[ti][metric]; if(ph) v = pop? v/pop : 0; parts.push({ti:ti,v:v,y0:s,y1:s+v}); s+=v; }); if(s>maxV)maxV=s; return parts; });
      maxV=maxV||1;
      var nice = niceMax(maxV);
      var X = function(i){ return m.l + (years.length<=1?iw/2:(i/(years.length-1))*iw); };
      var Y = function(v){ return m.t + ih - (v/nice)*ih; };
      var svgh="";
      var ticks=5;
      for(var k=0;k<=ticks;k++){ var tv=nice*k/ticks; var ty=Y(tv);
        svgh+='<line class="gridline" x1="'+m.l+'" y1="'+ty.toFixed(1)+'" x2="'+(W-m.r)+'" y2="'+ty.toFixed(1)+'"/>';
        svgh+='<text x="'+(m.l-9)+'" y="'+(ty+4).toFixed(1)+'" text-anchor="end">'+(metric==="amt"?money(tv):fmtInt(tv))+'</text>';
      }
      activeThemes.forEach(function(ti){
        var top="", bot="";
        for(var i2=0;i2<years.length;i2++){ var p=stacks[i2].find(function(o){return o.ti===ti;})||{y0:0,y1:0};
          top+=(i2?"L":"M")+X(i2).toFixed(1)+","+Y(p.y1).toFixed(1)+" ";
        }
        for(var i3=years.length-1;i3>=0;i3--){ var p2=stacks[i3].find(function(o){return o.ti===ti;})||{y0:0,y1:0};
          bot+="L"+X(i3).toFixed(1)+","+Y(p2.y0).toFixed(1)+" ";
        }
        var col=themeColor(THEMES[ti]);
        svgh+='<path d="'+top+bot+'Z" fill="'+col+'" fill-opacity="0.85" stroke="'+col+'" stroke-width="0.6"/>';
      });
      var step = years.length>24?5:years.length>12?2:1;
      for(var i4=0;i4<years.length;i4++){ if(i4%step===0||i4===years.length-1){
        svgh+='<text x="'+X(i4).toFixed(1)+'" y="'+(H-12)+'" text-anchor="middle">'+("'"+String(years[i4]).slice(2))+'</text>';
      }}
      svgh+='<line class="axisline" x1="'+m.l+'" y1="'+(m.t+ih)+'" x2="'+(W-m.r)+'" y2="'+(m.t+ih)+'"/>';
      svgh+='<g class="hoverLayer"></g>';
      svg.innerHTML=svgh;

      var hover=svg.querySelector('.hoverLayer');
      svg.onmousemove=function(e){
        var pt=svgPoint(svg,e); var i=Math.round(((pt.x-m.l)/iw)*(years.length-1));
        if(i<0||i>=years.length){hover.innerHTML="";hideTip();return;}
        var yv=years[i]; var parts=stacks[i]; var tot=parts.length?parts[parts.length-1].y1:0;
        hover.innerHTML='<line class="crosshair" x1="'+X(i).toFixed(1)+'" y1="'+m.t+'" x2="'+X(i).toFixed(1)+'" y2="'+(m.t+ih)+'"/>';
        var rowsH=activeThemes.slice().reverse().map(function(ti){var p=parts.find(function(o){return o.ti===ti;});var v=p?p.v:0; if(!v)return"";
          return '<div style="display:flex;justify-content:space-between;gap:12px"><span><span class="tt-dot" style="background:'+themeColor(THEMES[ti])+'"></span>'+esc(THEMES[ti])+'</span><b>'+(metric==="amt"?money(v):fmtInt(v))+'</b></div>';}).join("");
        var totLabel = metric==="amt" ? money(tot)+(ph?" / resident":"")+realNote() : fmtInt(tot);
        showTip('<div class="tt-h">'+yv+(ph?" · per resident":"")+'</div>'+rowsH+'<div style="margin-top:4px;border-top:1px solid rgba(128,128,128,.3);padding-top:3px;display:flex;justify-content:space-between;gap:12px"><span>Total</span><b>'+totLabel+'</b></div>',e.clientX,e.clientY);
      };
      svg.onmouseleave=function(){hover.innerHTML="";hideTip();};

      $('.j-trendLegend').innerHTML = activeThemes.map(function(ti){
        return '<span class="li"><span class="sw" style="background:'+themeColor(THEMES[ti])+'"></span>'+esc(THEMES[ti])+'</span>';}).join("");
    }

    /* ---------- Concentration over time ---------- */
    var CBLOCKS=[[1995,2000,"’95–00"],[2001,2005,"’01–05"],[2006,2010,"’06–10"],[2011,2015,"’11–15"],[2016,2020,"’16–20"],[2021,2025,"’21–25"]];
    function cblock(y){ for(var i=0;i<CBLOCKS.length;i++){ if(y>=CBLOCKS[i][0]&&y<=CBLOCKS[i][1]) return i; } return -1; }
    function renderConcentration(){
      var rows=filteredNoYear();
      var blocks=CBLOCKS.map(function(){return {rec:new Map(),tot:0,n:0};});
      for(var i=0;i<rows.length;i++){ var r=rows[i]; var bi=cblock(r[2]); if(bi<0) continue; var b=blocks[bi]; var a=rowAmt(r);
        b.rec.set(r[4],(b.rec.get(r[4])||0)+a); b.tot+=a; b.n++; }
      var top10=[], repeat=[];
      blocks.forEach(function(b,i){
        if(b.tot<=0){ top10.push(null); repeat.push(null); return; }
        var vals=Array.from(b.rec.values()).sort(function(x,y){return y-x;});
        var t10=vals.slice(0,10).reduce(function(s,v){return s+v;},0)/b.tot*100;
        var cnt=new Map(); for(var j=0;j<rows.length;j++){ var rr=rows[j]; var bj=cblock(rr[2]); if(bj===i) cnt.set(rr[4],(cnt.get(rr[4])||0)+1); }
        var rep=0; b.rec.forEach(function(v,kk){ if((cnt.get(kk)||0)>=2) rep+=v; });
        top10.push({v:t10,n:b.n,tot:b.tot}); repeat.push({v:rep/b.tot*100,n:b.n,tot:b.tot});
      });

      var svg=$('.j-concSvg');
      var W=1000,H=320,m={t:16,r:120,b:34,l:46};
      var iw=W-m.l-m.r, ih=H-m.t-m.b;
      var X=function(i){return m.l+(CBLOCKS.length<=1?iw/2:(i/(CBLOCKS.length-1))*iw);};
      var Y=function(v){return m.t+ih-(v/100)*ih;};
      var s="";
      for(var k=0;k<=4;k++){ var val=k*25, yy=Y(val);
        s+='<line class="gridline" x1="'+m.l+'" y1="'+yy+'" x2="'+(m.l+iw)+'" y2="'+yy+'"/>';
        s+='<text x="'+(m.l-8)+'" y="'+(yy+4)+'" text-anchor="end">'+val+'%</text>';
      }
      for(var ci=0;ci<CBLOCKS.length;ci++){ s+='<text x="'+X(ci)+'" y="'+(H-12)+'" text-anchor="middle">'+CBLOCKS[ci][2]+'</text>'; }
      var cA=cssv('--conc-a'), cB=cssv('--conc-b'), surf=cssv('--card');
      function drawLine(series,col){
        var d="",started=false; var last=null,lastIdx=-1;
        series.forEach(function(p,i){ if(!p){started=false;return;} var x=X(i),y=Y(p.v);
          d+=(started?"L":"M")+x.toFixed(1)+","+y.toFixed(1)+" "; started=true; last=p;lastIdx=i; });
        var out='<path d="'+d+'" fill="none" stroke="'+col+'" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>';
        series.forEach(function(p,i){ if(!p)return; var x=X(i),y=Y(p.v); var small=p.n<30;
          out+='<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="4.5" fill="'+(small?surf:col)+'" stroke="'+col+'" stroke-width="2"/>'; });
        return {out:out,last:last,lastIdx:lastIdx};
      }
      var A=drawLine(top10,cA), B=drawLine(repeat,cB);
      s+=A.out+B.out;
      s+='<line class="axisline" x1="'+m.l+'" y1="'+(m.t+ih)+'" x2="'+(m.l+iw)+'" y2="'+(m.t+ih)+'"/>';
      var aDy=4,bDy=4;
      if(A.last&&B.last&&Math.abs(A.last.v-B.last.v)<12){ if(A.last.v>=B.last.v){aDy=-4;bDy=16;}else{aDy=16;bDy=-4;} }
      function lbl(res,col,text,dy){ if(!res.last)return"";
        var x=X(res.lastIdx)+9, y=Y(res.last.v)+dy;
        return '<text x="'+x+'" y="'+y+'" fill="'+col+'" font-size="12.5" font-weight="600">'+Math.round(res.last.v)+'% '+text+'</text>'; }
      s+=lbl(A,cA,"top 10",aDy)+lbl(B,cB,"repeat",bDy);
      s+='<g class="concHover"></g>';
      svg.innerHTML=s;
      var hover=svg.querySelector('.concHover');
      svg.onmousemove=function(e){ var pt=svgPoint(svg,e); var i=Math.round((pt.x-m.l)/iw*(CBLOCKS.length-1));
        if(i<0||i>=CBLOCKS.length||!top10[i]){hover.innerHTML="";hideTip();return;}
        hover.innerHTML='<line class="crosshair" x1="'+X(i)+'" y1="'+m.t+'" x2="'+X(i)+'" y2="'+(m.t+ih)+'"/>';
        var b=top10[i], r=repeat[i];
        showTip('<div class="tt-h">'+CBLOCKS[i][0]+'–'+CBLOCKS[i][1]+'</div>'+
          '<div style="display:flex;justify-content:space-between;gap:14px"><span><span class="tt-dot" style="background:'+cA+'"></span>Top 10 share</span><b>'+Math.round(b.v)+'%</b></div>'+
          '<div style="display:flex;justify-content:space-between;gap:14px"><span><span class="tt-dot" style="background:'+cB+'"></span>Repeat recipients</span><b>'+Math.round(r.v)+'%</b></div>'+
          '<div style="margin-top:4px;color:var(--faint)">'+fmtGBP(b.tot)+realNote()+' · '+fmtInt(b.n)+' grants'+(b.n<30?" · small sample":"")+'</div>',e.clientX,e.clientY);
      };
      svg.onmouseleave=function(){hover.innerHTML="";hideTip();};
    }

    /* ---------- Recipients table ---------- */
    function renderRecs(rows){
      var map=new Map();
      for(var i=0;i<rows.length;i++){ var r=rows[i]; var o=map.get(r[4]); if(!o){o={amt:0,cnt:0,la:new Map(),th:new Array(THEMES.length).fill(0)};map.set(r[4],o);}
        var a=rowAmt(r); o.amt+=a;o.cnt++;o.la.set(r[0],(o.la.get(r[0])||0)+a);o.th[r[1]]+=a; }
      var arr=Array.from(map.entries()).map(function(ent){ var ri=ent[0],o=ent[1];
        var topLa=-1,tlv=-1; o.la.forEach(function(v,k){if(v>tlv){tlv=v;topLa=k;}});
        var topTh=0; for(var t=1;t<o.th.length;t++) if(o.th[t]>o.th[topTh]) topTh=t;
        return {name:RECS[ri], amt:o.amt, cnt:o.cnt, la:LAS[topLa]||"", laIdx:topLa, theme:THEMES[topTh], themeIdx:topTh};
      });
      var sKey=state.sort;
      arr.sort(function(a,b){ var av=a[sKey.key],bv=b[sKey.key];
        if(typeof av==="string"){av=av.toLowerCase();bv=bv.toLowerCase(); return av<bv?-sKey.dir:av>bv?sKey.dir:0;}
        return (av-bv)*sKey.dir; });
      var top=arr.slice(0,state.recLimit);
      var body=$('.j-recBody');
      if(!top.length){ body.innerHTML='<tr><td colspan="6" class="empty">No grants match these filters.</td></tr>'; }
      else body.innerHTML=top.map(function(o,i){
        var isTV=TV_SET.has(o.laIdx);
        return '<tr>'+
          '<td class="rank">'+(i+1)+'</td>'+
          '<td class="org">'+esc(o.name)+'</td>'+
          '<td class="la">'+esc(o.la)+(isTV?' <span class="tvtag" style="font-size:9px;color:var(--tv)">·TV</span>':'')+'</td>'+
          '<td class="num">'+fmtInt(o.cnt)+'</td>'+
          '<td class="num">'+fmtGBPfull(o.amt)+'</td>'+
          '<td><span class="tt-dot" style="background:'+themeColor(o.theme)+'"></span>'+esc(o.theme)+'</td>'+
        '</tr>';
      }).join("");
      $('.j-recHint').textContent = fmtInt(arr.length)+' recipients · '+(arr.length<=state.recLimit?'all shown':'top '+state.recLimit)+' by '+(sKey.key==="amt"?"£":sKey.key)+(state.real?" · 2025-26 £":"")+(state.perHead?" · totals (not per head)":"");
    }

    /* ---------- master render ---------- */
    function render(){
      var rows=filtered();
      renderKPI(rows); renderThemeBars(rows); renderFunderBars(rows); renderLABars(rows); renderCompare(); renderTrend(rows); renderConcentration(); renderRecs(rows);
      renderScopeNote(rows);
    }
    function renderScopeNote(rows){
      var label;
      if(state.area==="NE") label="<b>All North East</b> (12 authorities)";
      else if(state.area==="TV") label="<b>Tees Valley</b> (5 authorities)";
      else if(state.area==="NECA") label="<b>North East MSA</b> (7 authorities)";
      else label="<b>"+esc(LAS[state.area])+"</b>";
      var th = state.themes.size===THEMES.length?"all themes":(state.themes.size+" of "+THEMES.length+" themes");
      var fn = state.funders.size===FUNDERS.length?"":(state.funders.size===1?(" · funder: <b>"+esc(funderShort(FUNDERS[Array.from(state.funders)[0]]))+"</b>"):(" · "+state.funders.size+" funders"));
      var basis = (state.real?"<b>real 2025-26 £</b>":"nominal £")+(state.perHead?" · <b>per resident</b>":"");
      $('.j-scopeNote').innerHTML='Showing '+label+' · '+th+fn+' · '+state.yMin+'–'+state.yMax+' · '+basis+' · <b>'+fmtInt(rows.length)+'</b> grants';
    }

    /* ---------- controls wiring ---------- */
    var chipWrap=$('.j-themeChips');
    THEMES.forEach(function(t,i){
      var c=document.createElement('button'); c.type="button"; c.className="chip"; c.setAttribute('aria-pressed','true'); c.dataset.i=i;
      c.innerHTML='<span class="dot" style="background:'+themeColor(t)+'"></span>'+esc(t);
      c.addEventListener('click',function(){
        if(state.themes.has(i)){ if(state.themes.size>1) state.themes.delete(i); }
        else state.themes.add(i);
        syncThemeChips(); render();
      });
      chipWrap.appendChild(c);
    });
    function syncThemeChips(){ Array.prototype.forEach.call(chipWrap.children,function(c){ c.setAttribute('aria-pressed', state.themes.has(+c.dataset.i)?"true":"false"); }); }

    var areaSeg=$('.j-areaSeg');
    areaSeg.addEventListener('click',function(e){ var b=e.target.closest('button'); if(!b)return;
      state.area=b.dataset.area; syncArea(); render(); });
    function syncArea(){
      Array.prototype.forEach.call(areaSeg.children,function(b){ b.setAttribute('aria-pressed', b.dataset.area===state.area?"true":"false"); });
      var pick=$('.j-laPick');
      pick.value = (typeof state.area==="number")?String(state.area):"";
    }
    var laPick=$('.j-laPick');
    laPick.innerHTML='<option value="">Focus an authority…</option>'+
      LAS.map(function(n,i){return {n:n,i:i};}).sort(function(a,b){return a.n.localeCompare(b.n);}).map(function(o){return '<option value="'+o.i+'">'+esc(o.n)+(TV_SET.has(o.i)?" (TV)":"")+'</option>';}).join("");
    laPick.addEventListener('change',function(){ if(laPick.value===""){state.area="NE";}else{state.area=+laPick.value;} syncArea(); render(); });

    var yMinI=$('.j-yMin'), yMaxI=$('.j-yMax');
    [yMinI,yMaxI].forEach(function(s){s.min=YMIN;s.max=YMAX;s.step=1;});
    yMinI.value=YMIN; yMaxI.value=YMAX;
    function yearUpdate(){
      var a=+yMinI.value,b=+yMaxI.value; if(a>b){var tmp=a;a=b;b=tmp;}
      state.yMin=a; state.yMax=b;
      $('.j-yearRead').textContent=a+" – "+b;
      var span=YMAX-YMIN||1;
      var f=$('.j-yearFill');
      f.style.left=((a-YMIN)/span*100)+"%"; f.style.width=(((b-a)/span)*100)+"%";
    }
    yMinI.addEventListener('input',function(){yearUpdate();render();});
    yMaxI.addEventListener('input',function(){yearUpdate();render();});
    $$('.presets button').forEach(function(b){ b.addEventListener('click',function(){
      var sp=b.dataset.span;
      if(sp==="all"){yMinI.value=YMIN;} else {yMinI.value=Math.max(YMIN,YMAX-(+sp)+1);}
      yMaxI.value=YMAX; yearUpdate(); render();
    });});

    $('.j-resetBtn').addEventListener('click',function(){
      state.area="NE"; state.themes=new Set(THEMES.map(function(_,i){return i;})); state.funders=new Set(FUNDERS.map(function(_,i){return i;})); state.yMin=YMIN;state.yMax=YMAX;
      state.real=false; state.perHead=false; state.recLimit=25;
      $$('.j-basisSeg button').forEach(function(x){x.setAttribute('aria-pressed',x.dataset.real==="0"?"true":"false");});
      $$('.j-phSeg button').forEach(function(x){x.setAttribute('aria-pressed',x.dataset.ph==="0"?"true":"false");});
      $$('.j-recTop button').forEach(function(x){x.setAttribute('aria-pressed',x.dataset.n==="25"?"true":"false");});
      yMinI.value=YMIN;yMaxI.value=YMAX; yearUpdate(); syncArea(); syncThemeChips(); render();
    });

    $('.j-basisSeg').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;
      state.real = b.dataset.real==="1";
      Array.prototype.forEach.call(e.currentTarget.children,function(x){x.setAttribute('aria-pressed',x===b?"true":"false");});
      render();});
    $('.j-phSeg').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;
      state.perHead = b.dataset.ph==="1";
      Array.prototype.forEach.call(e.currentTarget.children,function(x){x.setAttribute('aria-pressed',x===b?"true":"false");});
      render();});

    $('.j-trendMetric').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;
      state.metric=b.dataset.m;
      Array.prototype.forEach.call(e.currentTarget.children,function(x){x.setAttribute('aria-pressed',x===b?"true":"false");});
      render();});

    $('.j-recTop').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;
      state.recLimit=+b.dataset.n;
      Array.prototype.forEach.call(e.currentTarget.children,function(x){x.setAttribute('aria-pressed',x===b?"true":"false");});
      renderRecs(filtered());});

    $$('table.rec th[data-sort]').forEach(function(th){ th.addEventListener('click',function(){
      var k=th.dataset.sort;
      if(state.sort.key===k){state.sort.dir*=-1;}else{state.sort={key:k,dir:(k==="name"||k==="la"||k==="theme")?1:-1};}
      $$('table.rec th .arr').forEach(function(a){a.remove();});
      var arrEl=document.createElement('span');arrEl.className="arr";arrEl.textContent=state.sort.dir<0?"▼":"▲";th.appendChild(arrEl);
      renderRecs(filtered());
    });});

    /* ---------- init + register for theme re-render ---------- */
    yearUpdate(); syncArea(); syncThemeChips(); render();
    INSTANCES.push(render);
  }
})();
