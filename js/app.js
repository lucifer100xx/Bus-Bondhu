/* বাসবন্ধু (BusBondhu) — অ্যাপ লজিক: সার্চ, ম্যাপ, UI. Data: js/data.js */
/* ===== স্টপেজের বাংলা নাম (ইংরেজি কী -> বাংলা) ===== */
function bnStop(s){ return STOP_BN[s] || s; }

/* ===== পরিচিত জায়গা -> কাছের স্টপেজ (সার্চে পাওয়া যাবে) ===== */
function statusRank(b){ var st=(b[3]||{}).status; return st==='superseded'?2:(st==='uncertain'?1:0); }

var BN_DIGITS = "০১২৩৪৫৬৭৮৯";
function bnNum(n){ return String(n).replace(/[0-9]/g,function(d){return BN_DIGITS[+d];}); }
function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'); }

/* সব স্টপেজ + এলাকার নাম */
var ALL_STOPS = [], STOP_SET = {};
BUSES.forEach(function(b){ b[2].forEach(function(s){ if(!STOP_SET[s]){STOP_SET[s]=1;ALL_STOPS.push(s);} }); });
ALL_STOPS.sort();
document.getElementById('statBus').textContent = bnNum(BUSES.length);
document.getElementById('statStop').textContent = bnNum(ALL_STOPS.length);

/* ===== ইন্টার‌্যাক্টিভ মানচিত্র (Leaflet + OpenStreetMap) =====
   প্রধান স্টপেজের আনুমানিক আসল অবস্থান; জানা না থাকলে রুটের জানা
   স্টপেজগুলোর মাঝে অনুমান করে বসানো হয় — মানচিত্রে তা লেখাও আছে। */
var MAP_TYPE_BN = {metro:"মেট্রোরেল স্টেশন — পাশেই একই এলাকার বাস স্টপেজ",
  terminal:"টার্মিনাল / গুরুত্বপূর্ণ জায়গা", major:"প্রধান বাস স্টপেজ"};
var MAP_ACCENT = {green:"#00a651",dark:"#b9f45a",cream:"#ee4a12"};
var MAP_ALIGHT = {green:"#e5484d",dark:"#ff5a3c",cream:"#8e1f2f"};
var MAP_BUS_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="14" rx="3"/><path d="M4 10h16M8 21l1.5-4M16 21l-1.5-4"/><circle cx="8.2" cy="13.6" r=".7" fill="currentColor" stroke="none"/><circle cx="15.8" cy="13.6" r=".7" fill="currentColor" stroke="none"/></svg>';
var MAP_FLAG_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 21V4"/><path d="M6 5h11l-2.6 3.5L17 12H6" fill="currentColor" stroke="none"/></svg>';
var MAP_FLOWER_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor">'
  +'<circle cx="12" cy="5.6" r="3.4"/><circle cx="18.1" cy="10" r="3.4"/><circle cx="15.8" cy="17.2" r="3.4"/>'
  +'<circle cx="8.2" cy="17.2" r="3.4"/><circle cx="5.9" cy="10" r="3.4"/></g>'
  +'<circle cx="12" cy="12" r="2.6" fill="#ffd166"/></svg>';
var MAP_SWAP_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h13M13.5 4.5L17 8l-3.5 3.5M20 16H7M10.5 12.5L7 16l3.5 3.5"/></svg>';
var WOMEN_ICO='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="5"/><path d="M12 13v8M8.5 17.5h7"/></svg>';
var mapObj=null, mapMarkerLayer=null, mapRouteLayer=null, mapMarkersByStop={},
    mapFilter="all", mapCurrent=null, mapTileErr=0, mapBusToken=0, mapBusMarker=null;
function mapTheme(){ return document.documentElement.getAttribute("data-theme")||"cream"; }
function mapReduceMotion(){
  return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}
function mapPinIcon(cls,size){
  var inner="";
  if(cls.indexOf("pin-board")>-1 || cls.indexOf("pin-alight")>-1){
    inner='<span class="pin-ico pin-ico-bus">'+MAP_BUS_SVG+'</span>'
      +'<span class="pin-ico pin-ico-flag">'+MAP_FLAG_SVG+'</span>';
  }
  return L.divIcon({className:"map-pin-wrap"+(inner?" pin-end-wrap":""),html:'<span class="map-pin '+cls+'">'+inner+'</span>',
    iconSize:[size,size],iconAnchor:[size/2,size-2],popupAnchor:[0,-size+4]});
}
function mapDotIcon(theme,k){
  if(theme==="cream")
    return L.divIcon({className:"map-dot-wrap",
      html:'<span class="map-flower'+(k%2?" f2":"")+'">'+MAP_FLOWER_SVG+'</span>',
      iconSize:[21,21],iconAnchor:[10.5,10.5]});
  return L.divIcon({className:"map-dot-wrap",html:'<span class="map-dot"></span>',
    iconSize:[13,13],iconAnchor:[6.5,6.5]});
}
function mapTransferIcon(women){
  return L.divIcon({className:"map-dot-wrap",html:'<span class="map-transfer'+(women?" women":"")+'">'+MAP_SWAP_SVG+'</span>',
    iconSize:[44,44],iconAnchor:[22,22]});
}
function mapBusIcon(women){
  return L.divIcon({className:"map-dot-wrap",html:'<span class="map-bus'+(women?" women":"")+'">'+MAP_BUS_SVG+'</span>',
    iconSize:[42,42],iconAnchor:[21,21]});
}
function initMap(){
  var el=document.getElementById("map");
  if(!el) return;
  if(typeof L==="undefined"){
    document.getElementById("mapFallback").className="map-fallback show";
    return;
  }
  mapObj=L.map("map",{scrollWheelZoom:false,zoomControl:false,attributionControl:true});
  L.control.zoom({position:"topright"}).addTo(mapObj); mapObj
    .setView([23.81,90.38],11);
  var tiles=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{
    maxZoom:18,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'});
  tiles.on("tileerror",function(){
    mapTileErr++;
    if(mapTileErr>6) document.getElementById("mapFallback").className="map-fallback show";
  });
  tiles.on("tileload",function(){
    document.getElementById("mapFallback").className="map-fallback";
  });
  tiles.addTo(mapObj);
  mapMarkerLayer=L.layerGroup().addTo(mapObj);
  mapRouteLayer=L.layerGroup().addTo(mapObj);
  renderMapMarkers();
  mapHome(false);
  setTimeout(function(){ if(mapObj){ mapObj.invalidateSize(); if(!mapCurrent) mapHome(false); } },250);
}
function renderMapMarkers(){
  if(!mapObj) return;
  mapMarkerLayer.clearLayers(); mapMarkersByStop={};
  MAP_POINTS.forEach(function(pt){
    var stop=pt[0],type=pt[1],label=pt[2]||bnStop(stop);
    if(mapFilter!=="all" && mapFilter!==type) return;
    if(!STOP_COORDS[stop]) return;
    var setStop=pt[3]||stop;
    if(!STOP_SET[setStop]) return;
    var size=type==="terminal"?29:25;
    var m=L.marker(STOP_COORDS[stop],{icon:mapPinIcon("pin-"+type,size),title:label,keyboard:false});
    m.bindPopup('<div class="map-pop-name">'+esc(label)+'</div>'
      +'<div class="map-pop-type">'+esc(MAP_TYPE_BN[type])+'</div>'
      +'<div class="map-pop-btns">'
      +'<button type="button" data-map-set="from" data-map-stop="'+esc(setStop)+'">এখান থেকে যাব</button>'
      +'<button type="button" class="alt" data-map-set="to" data-map-stop="'+esc(setStop)+'">এখানে যাব</button>'
      +'</div>');
    m.addTo(mapMarkerLayer);
    if(!mapMarkersByStop[stop]) mapMarkersByStop[stop]=m;
  });
}
function mapSetFromTo(stop,which){
  var f=document.getElementById("fromInput"),t=document.getElementById("toInput");
  var target=which==="from"?f:t, other=which==="from"?t:f;
  target.value=bnStop(stop); target.setAttribute("data-stop",stop);
  if(mapObj) mapObj.closePopup();
  var fStop=f.getAttribute("data-stop"),tStop=t.getAttribute("data-stop");
  if(fStop && tStop && fStop!==tStop && f.value.trim() && t.value.trim()){ doSearch(); return; }
  document.getElementById("searchCard").scrollIntoView({behavior:"smooth",block:"start"});
  setTimeout(function(){ other.focus(); },450);
}
document.getElementById("map").addEventListener("click",function(e){
  var btn=e.target.closest?e.target.closest("[data-map-set]"):null;
  if(btn) mapSetFromTo(btn.getAttribute("data-map-stop"),btn.getAttribute("data-map-set"));
});
Array.prototype.forEach.call(document.querySelectorAll("#mapSeg button"),function(btn){
  btn.addEventListener("click",function(){
    Array.prototype.forEach.call(document.querySelectorAll("#mapSeg button"),function(x){x.className="";});
    btn.className="on"; mapFilter=btn.getAttribute("data-mapfilter"); renderMapMarkers();
  });
});
function mapStopBus(){ mapBusToken++; mapBusMarker=null; }
document.getElementById("mapClearBtn").addEventListener("click",function(){
  mapCurrent=null; mapStopBus();
  if(mapRouteLayer) mapRouteLayer.clearLayers();
  document.getElementById("mapRouteCard").className="map-route-card";
  document.querySelector(".map-shell").classList.remove("has-route");
  mapHome(true);
});
function mapHome(animate){
  if(!mapObj) return;
  /* mul Dhaka (Uttara theke Jatrabari, Bosila theke Demra);
     Gazipur/Savar/Chashara pin pan ba zoom-out korlei asbe */
  mapObj.fitBounds(L.latLngBounds([[23.688,90.330],[23.887,90.478]]),
    {padding:[18,18],animate:!!animate && !mapReduceMotion()});
}
/* রুটের স্টপেজগুলোর অবস্থান: জানা থাকলে আসল, না থাকলে মাঝে অনুমান */
function coordsForStops(stops){
  var known=[];
  stops.forEach(function(s,k){ if(STOP_COORDS[s]) known.push(k); });
  if(!known.length) return stops.map(function(){return null;});
  return stops.map(function(s,k){
    if(STOP_COORDS[s]) return STOP_COORDS[s];
    var before=null,after=null;
    known.forEach(function(a){ if(a<k) before=a; if(a>k && after===null) after=a; });
    if(before!==null && after!==null){
      var A=STOP_COORDS[stops[before]],B=STOP_COORDS[stops[after]],r=(k-before)/(after-before);
      return [A[0]+(B[0]-A[0])*r, A[1]+(B[1]-A[1])*r];
    }
    if(known.length>=2){
      var i1=before!==null?before:known[0], i2=before!==null?known[known.length-2]:known[1];
      if(before!==null){ i1=known[known.length-1]; i2=known[known.length-2]; }
      var P=STOP_COORDS[stops[i1]],Q=STOP_COORDS[stops[i2]],steps=Math.abs(k-i1);
      var dLat=(P[0]-Q[0])/Math.max(1,Math.abs(i1-i2)), dLng=(P[1]-Q[1])/Math.max(1,Math.abs(i1-i2));
      return [P[0]+dLat*steps*0.6, P[1]+dLng*steps*0.6];
    }
    return null;
  });
}
function mapCard(html){
  var c=document.getElementById("mapRouteCard");
  c.innerHTML=html; c.className="map-route-card show";
}
function mapSegPoints(bus,i,j){
  var step=j>=i?1:-1, seg=[];
  for(var k=i;;k+=step){ seg.push(bus[2][k]); if(k===j) break; }
  var pts=coordsForStops(seg);
  return {seg:seg,pts:pts,line:pts.filter(function(p){return p;})};
}
/* theme onujayi route line: sobuj glowing, dark lime glow, cream dashed komla */
function mapDrawLine(line,theme,women){
  if(line.length<2) return;
  var base={lineJoin:"round",lineCap:"round",interactive:false};
  function add(opts){
    var o={}; for(var k in base) o[k]=base[k];
    for(var k2 in opts) o[k2]=opts[k2];
    L.polyline(line,o).addTo(mapRouteLayer);
  }
  if(women){
    /* pink bus: theme jai hok, route line golapi — chokhe porbei */
    add({color:"#e64980",weight:18,opacity:.26});
    add({color:"#ffffff",weight:10,opacity:.92});
    if(theme==="cream")
      add({color:"#d6336c",weight:6.5,opacity:.98,dashArray:"11 10",className:"route-dash-cream route-flow-cream"});
    else
      add({color:"#d6336c",weight:7.5,opacity:.98,className:"route-glow-green"});
    add({color:"#ffffff",weight:2,opacity:.9,dashArray:"1 16",className:"route-flow"});
  } else if(theme==="dark"){
    add({color:"#a8e63a",weight:19,opacity:.18});
    add({color:"#a8e63a",weight:10,opacity:.30});
    add({color:"#b9f45a",weight:6,opacity:.98,className:"route-glow-lime"});
    add({color:"#ffffff",weight:1.8,opacity:.9,dashArray:"1 16",className:"route-flow"});
  } else if(theme==="cream"){
    add({color:"#fff6e6",weight:11,opacity:.95});
    add({color:"#ee4a12",weight:6.5,opacity:.98,dashArray:"11 10",className:"route-dash-cream route-flow-cream"});
  } else {
    add({color:"#00a651",weight:18,opacity:.24});
    add({color:"#ffffff",weight:10,opacity:.92});
    add({color:"#00a651",weight:7.5,opacity:.98,className:"route-glow-green"});
    add({color:"#ffffff",weight:2,opacity:.85,dashArray:"1 16",className:"route-flow"});
  }
}
function mapAddStopDots(seg,pts,theme){
  seg.forEach(function(s,k){
    if(!pts[k] || k===0 || k===seg.length-1) return;
    if(theme==="green"){
      L.circleMarker(pts[k],{radius:5,color:"#009a4d",weight:3,fillColor:"#ffffff",fillOpacity:1})
        .bindTooltip(bnStop(s),{direction:"top",className:"map-tip"}).addTo(mapRouteLayer);
    } else {
      L.marker(pts[k],{icon:mapDotIcon(theme,k),keyboard:false})
        .bindTooltip(bnStop(s),{direction:"top",className:"map-tip"}).addTo(mapRouteLayer);
    }
  });
}
function mapAddEndPin(point,cls,label,women){
  if(!point) return;
  L.marker(point,{icon:mapPinIcon(cls+(women?" pin-women":""),38),zIndexOffset:600,keyboard:false})
    .bindTooltip(label,{permanent:true,direction:"top",className:"map-tip",offset:[0,-34]})
    .addTo(mapRouteLayer);
}
/* line diye bus chinho chole — live position noy, shudhu poth bojhate */
function mapStartBus(line,women){
  mapStopBus();
  if(!mapObj || line.length<2) return;
  var latlngs=line.map(function(p){ return L.latLng(p[0],p[1]); });
  var cum=[0],total=0,k;
  for(k=1;k<latlngs.length;k++){
    total+=latlngs[k].distanceTo(latlngs[k-1]); cum.push(total);
  }
  if(!total) return;
  var marker=L.marker(latlngs[0],{icon:mapBusIcon(women),interactive:false,keyboard:false,zIndexOffset:700})
    .addTo(mapRouteLayer);
  mapBusMarker=marker;
  function posAt(d){
    var s=1;
    while(s<cum.length-1 && cum[s]<d) s++;
    var segLen=cum[s]-cum[s-1]||1, r=(d-cum[s-1])/segLen;
    r=Math.max(0,Math.min(1,r));
    return [latlngs[s-1].lat+(latlngs[s].lat-latlngs[s-1].lat)*r,
            latlngs[s-1].lng+(latlngs[s].lng-latlngs[s-1].lng)*r];
  }
  if(mapReduceMotion()){ marker.setLatLng(posAt(total*.45)); return; }
  var token=++mapBusToken;
  var dur=Math.max(6000,Math.min(16000,total*1.1)), pause=1300, t0=null;
  function frame(ts){
    if(token!==mapBusToken) return;
    if(t0===null) t0=ts;
    var el=(ts-t0)%(dur+pause);
    var r=el>=dur?1:el/dur;
    marker.setLatLng(posAt(total*(0.035+0.93*r)));
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
function mapFitLine(line){
  if(!mapObj || !line.length) return;
  if(line.length===1){ mapObj.setView(line[0],13); return; }
  /* card jekhane thake (dark e upore, sobuj/cream e niche) sei dike card-er
     asol uchchota onujayi jayga chhara hoy, jate pin card-er niche na dhake */
  var dark=mapTheme()==="dark";
  var card=document.getElementById("mapRouteCard");
  var ch=(card && card.className.indexOf("show")>-1)?Math.min(card.offsetHeight,200):110;
  mapObj.fitBounds(L.latLngBounds(line),{
    paddingTopLeft:[34,dark?ch+54:48],
    paddingBottomRight:[34,dark?48:ch+54],
    maxZoom:15,animate:false});
}
function mapWarnHtml(bus){
  var m=meta(bus),html="";
  if(m.women) html+='<div class="rc-women">'+WOMEN_ICO+'<span><b>শুধু নারীদের জন্য</b> — পুরুষ যাত্রী উঠতে পারবেন না</span></div>';
  if(m.fareUncertain) html+='<div class="rc-warn">ভাড়া চার্ট অনুযায়ী — ওঠার আগে জিজ্ঞেস করে নিন</div>';
  return html;
}
function drawRouteOnMap(bus,i,j,est,opts){
  mapCurrent={kind:"route",bus:bus,i:i,j:j,est:est};
  if(!mapObj) return;
  mapStopBus(); mapRouteLayer.clearLayers();
  var theme=mapTheme(), sp=mapSegPoints(bus,i,j), women=!!meta(bus).women;
  mapDrawLine(sp.line,theme,women);
  mapAddStopDots(sp.seg,sp.pts,theme);
  mapAddEndPin(sp.pts[0],"pin-board","উঠবেন: "+bnStop(sp.seg[0]),women);
  mapAddEndPin(sp.pts[sp.pts.length-1],"pin-alight","নামবেন: "+bnStop(sp.seg[sp.seg.length-1]),women);
  mapStartBus(sp.line,women);
  document.querySelector(".map-shell").classList.add("has-route");
  mapCard("<b>"+esc(bus[0])+"</b>"+mapWarnHtml(bus)
    +'<div class="rc-line">'+esc(bnStop(sp.seg[0]))+" → "+esc(bnStop(sp.seg[sp.seg.length-1]))
    +" · "+bnNum(Math.abs(j-i))+"টি স্টপেজ</div>"
    +(est?'<div class="rc-fare">ভাড়া '+esc(fareLabel(est,bus))+" · সময় "+esc(fmtTime(est.lo,est.hi))+"</div>":"")
    +(sp.line.length<2?'<div class="rc-line">এই রুটের স্টপেজের অবস্থান মানচিত্রে জানা নেই।</div>':""));
  if(!opts || opts.fit!==false) mapFitLine(sp.line);
}
/* সরাসরি বাস না থাকলে সেরা একবার-বদল পরিকল্পনা দুই ধাপে এঁকে দেখানো */
function drawPlanOnMap(plan,opts){
  mapCurrent={kind:"plan",plan:plan};
  if(!mapObj) return;
  mapStopBus(); mapRouteLayer.clearLayers();
  var theme=mapTheme(), legs=plan.legs;
  var parts=legs.map(function(l){ return mapSegPoints(l.bus,l.i,l.j); });
  parts.forEach(function(sp,n){ mapDrawLine(sp.line,theme,!!meta(legs[n].bus).women); });
  parts.forEach(function(sp){ mapAddStopDots(sp.seg,sp.pts,theme); });
  var first=parts[0], last=parts[parts.length-1];
  mapAddEndPin(first.pts[0],"pin-board","উঠবেন: "+bnStop(legs[0].from),!!meta(legs[0].bus).women);
  mapAddEndPin(last.pts[last.pts.length-1],"pin-alight","নামবেন: "+bnStop(legs[legs.length-1].to),!!meta(legs[legs.length-1].bus).women);
  var tPoint=first.pts[first.pts.length-1]||STOP_COORDS[plan.stop];
  if(tPoint){
    L.marker(tPoint,{icon:mapTransferIcon(legs.some(function(l){return !!meta(l.bus).women;})),zIndexOffset:650,keyboard:false})
      .bindTooltip("বাস বদল: "+bnStop(plan.stop),
        {permanent:true,direction:"top",className:"map-tip",offset:[0,-24]})
      .addTo(mapRouteLayer);
  }
  var allLine=[];
  parts.forEach(function(sp){ allLine=allLine.concat(sp.line); });
  mapStartBus(allLine,legs.some(function(l){return !!meta(l.bus).women;}));
  document.querySelector(".map-shell").classList.add("has-route");
  var fare=0,lo=0,hi=0,warn="";
  legs.forEach(function(l){ fare+=l.est.fare; lo+=l.est.lo; hi+=l.est.hi; warn+=mapWarnHtml(l.bus); });
  var wait=legs.length-1;
  mapCard("<b>বাস বদলে যাত্রা</b>"+warn
    +legs.map(function(l,n){
      return '<div class="rc-line">'+bnNum(n+1)+") <b>"+esc(l.bus[0])+"</b>"+(meta(l.bus).women?' <b style="color:#e64980">♀ শুধু নারীদের</b>':'')+" · "
        +esc(bnStop(l.from))+" → "+esc(bnStop(l.to))+"</div>";
    }).join("")
    +'<div class="rc-fare">মোট ভাড়া (শুধু ধারণা) '+esc(fareTotalLabel(legs))+" · সময় প্রায় "
    +esc(fmtTime(lo+wait*5,hi+wait*15))+"</div>");
  if(!opts || opts.fit!==false) mapFitLine(allLine);
}
function drawEndpointsOnMap(f,t,opts){
  mapCurrent={kind:"endpoints",from:f,to:t};
  if(!mapObj) return;
  mapStopBus(); mapRouteLayer.clearLayers();
  var theme=mapTheme(),pts=[];
  [[f,"pin-board","শুরু: "],[t,"pin-alight","গন্তব্য: "]].forEach(function(x){
    if(STOP_COORDS[x[0]]){
      pts.push(STOP_COORDS[x[0]]);
      mapAddEndPin(STOP_COORDS[x[0]],x[1],x[2]+bnStop(x[0]));
    }
  });
  if(pts.length===2){
    L.polyline(pts,{color:MAP_ACCENT[theme],weight:8,opacity:.22,lineCap:"round",interactive:false})
      .addTo(mapRouteLayer);
    L.polyline(pts,{color:MAP_ALIGHT[theme],weight:4,dashArray:"8 9",opacity:.9,
      lineCap:"round",interactive:false}).addTo(mapRouteLayer);
  }
  document.querySelector(".map-shell").classList.add("has-route");
  mapCard("<b>"+esc(lastSearch && lastSearch.fromInfo?lastSearch.fromInfo.label:bnStop(f))+" → "
    +esc(lastSearch && lastSearch.toInfo?lastSearch.toInfo.label:bnStop(t))+"</b>"
    +'<div class="rc-line">সরাসরি বাস নেই — নিচে বাস বদলে যাওয়ার পরিকল্পনা দেখুন।</div>');
  if(!opts || opts.fit!==false) mapFitLine(pts);
}
function mapShowSearch(results){
  if(!mapObj || !lastSearch) return;
  if(results && results.length){
    /* map-e prothome sobar jonno bus tai dekhano hoy; shudhu pink thakle pink-i */
    var r=results.filter(function(x){return !meta(x.bus).women;})[0]||results[0];
    drawRouteOnMap(r.bus,r.i,r.j,r.est);
    return;
  }
  var plans=transferPlans(lastSearch.fromInfo.stops,lastSearch.toInfo.stops,resultType);
  if(plans.length){ drawPlanOnMap(plans[0]); return; }
  drawEndpointsOnMap(lastSearch.from,lastSearch.to);
}
function mapFocusStop(stop){
  if(!mapObj || !STOP_COORDS[stop]) return;
  mapObj.panTo(STOP_COORDS[stop]);
  var m=mapMarkersByStop[stop];
  if(m) setTimeout(function(){ m.openPopup(); },350);
}
/* theme bodlale aanka route/plan notun style e abar aanka hoy, view jaygay thake */
var mapLastTheme="cream";
function mapRestyle(name){
  if(!mapObj) return;
  /* card-er dik bodlale (dark <-> sobuj/cream) route abar fit kore dekhano hoy,
     nahole card pin dheke felte pare; ek-i dike thakle view jaygay thake */
  var fit=(mapLastTheme==="dark")!==(name==="dark");
  mapLastTheme=name;
  if(mapCurrent){
    if(mapCurrent.kind==="route")
      drawRouteOnMap(mapCurrent.bus,mapCurrent.i,mapCurrent.j,mapCurrent.est,{fit:fit});
    else if(mapCurrent.kind==="plan")
      drawPlanOnMap(mapCurrent.plan,{fit:fit});
    else if(mapCurrent.kind==="endpoints")
      drawEndpointsOnMap(mapCurrent.from,mapCurrent.to,{fit:fit});
  }
  setTimeout(function(){ if(mapObj) mapObj.invalidateSize(); },60);
}
initMap();

/* Journey-first mobile map: retain its dimensions for route drawing, but make
   the collapsed map inaccessible until explicitly opened. */
function setMapOpen(open, scroll){
  var sec=document.getElementById('mapSec'), panel=document.getElementById('mapContent');
  var btn=document.getElementById('mapToggle');
  if(!sec || !panel || !btn) return;
  sec.classList.toggle('map-collapsed',!open);
  panel.inert=!open;
  panel.setAttribute('aria-hidden',String(!open));
  btn.setAttribute('aria-expanded',String(open));
  btn.innerHTML=open?'মানচিত্র লুকান <span aria-hidden="true">▴</span>':'মানচিত্র খুলুন <span aria-hidden="true">▾</span>';
  if(open && mapObj) requestAnimationFrame(function(){ mapObj.invalidateSize(); });
  if(open && scroll) sec.scrollIntoView({behavior:mapReduceMotion()?'auto':'smooth',block:'start'});
}
(function(){
  var btn=document.getElementById('mapToggle');
  if(!btn) return;
  setMapOpen(!window.matchMedia('(max-width: 760px)').matches,false);
  btn.addEventListener('click',function(){setMapOpen(btn.getAttribute('aria-expanded')!=='true',false);});
  document.getElementById('showResultMap').addEventListener('click',function(){setMapOpen(true,true);});
  Array.prototype.forEach.call(document.querySelectorAll('a[href="#mapSec"]'),function(a){
    a.addEventListener('click',function(){setMapOpen(true,false);});
  });
  if(location.hash==='#mapSec') setMapOpen(true,false);
  window.addEventListener('hashchange',function(){if(location.hash==='#mapSec') setMapOpen(true,false);});
})();


/* খোঁজার জন্য স্বাভাবিক রূপ: বাংলা সংখ্যা->ইংরেজি, ছোট হাতের, বিরামচিহ্ন বাদ */
function norm(s){
  return (s||'').replace(/[০-৯]/g,function(d){return BN_DIGITS.indexOf(d);})
    .toLowerCase().replace(/[-–—_,.()\/]/g,' ').replace(/\s+/g,' ').trim();
}
/* বানান ভুল সহ্য করার জন্য ছোট সম্পাদনা-দূরত্ব */
function editDist(a,b){
  if(Math.abs(a.length-b.length)>2) return 99;
  var prev=[],i,j;
  for(j=0;j<=b.length;j++) prev[j]=j;
  for(i=1;i<=a.length;i++){
    var cur=[i];
    for(j=1;j<=b.length;j++){
      cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
    }
    prev=cur;
  }
  return prev[b.length];
}
/* একটি নাম কতটা মিলল: ০=হুবহু, ১=শুরুতে, ২=ভেতরে, ৩=শব্দে, ৪=বানান কাছাকাছি, -১=মিল নেই */
function matchScore(query, name){
  var q=norm(query), n=norm(name);
  if(!q) return 5;
  if(n===q) return 0;
  if(n.indexOf(q)===0) return 1;
  if(n.indexOf(q)>-1) return 2;
  var words=n.split(' '), qw=q.split(' ');
  var allWords = qw.every(function(w){ return words.some(function(x){return x.indexOf(w)===0;}); });
  if(allWords) return 3;
  /* সংখ্যা থাকলে (মিরপুর ১০, উত্তরা ১৩ সেক্টর) বানান-কাছাকাছি মিলে চুপচাপ অন্য নম্বরে যাওয়া যাবে না */
  if(/[0-9]/.test(q) || /[0-9]/.test(n)) return -1;
  if(q.length>=4 && editDist(q,n)<=2) return 4;
  if(q.length>=4 && words.some(function(w){return editDist(q,w)<=1;})) return 4;
  return -1;
}
function stopScore(query, stop){
  var a=matchScore(query,stop), b=matchScore(query,bnStop(stop));
  if(a<0) return b; if(b<0) return a; return Math.min(a,b);
}
/* ব্যবহারকারীর লেখা থেকে আসল স্টপেজ বের করা */
function resolveStop(query){
  var q=(query||'').trim(); if(!q) return null;
  var best=null,bestScore=99;
  ALL_STOPS.forEach(function(s){
    var sc=stopScore(q,s);
    if(sc>-1 && sc<bestScore){bestScore=sc;best=s;}
  });
  /* পরিচিত জায়গা? */
  var pBest=null,pScore=99;
  PLACES.forEach(function(p){
    var s1=matchScore(q,p[0]),s2=matchScore(q,p[1]);
    var sc=s1<0?s2:(s2<0?s1:Math.min(s1,s2));
    if(sc>-1 && sc<pScore){pScore=sc;pBest=p;}
  });
  if(pBest && pScore===0 && bestScore>0) return pBest[2];
  if(best && bestScore<=2) return best;
  if(pBest && pScore<=2) return pBest[2];
  if(best) return best;
  if(pBest) return pBest[2];
  return null;
}
function findStopIdx(stops, stopKey){
  for(var i=0;i<stops.length;i++) if(stops[i]===stopKey) return i;
  return -1;
}
function meta(b){ return b[3]||{}; }
function badgesHtml(b){
  var m=meta(b),h='';
  if(m.women) h+='<span class="badge women">♀ শুধু নারীদের জন্য</span>';
  if(m.inter) h+='<span class="badge franchise">আন্তঃজেলা রুট</span>';
  if(m.ac) h+='<span class="badge ac">এসি বাস</span>';
  if(m.franchise) h+='<span class="badge franchise">নতুন ফ্র্যাঞ্চাইজি রুট</span>';
  if(m.partial) h+='<span class="badge">শুধু প্রধান স্টপেজ দেওয়া</span>';
  if(m.warn) h+='<span class="badge franchise">তথ্যে মতভেদ আছে</span>';
  if(m.status==='superseded') h+='<span class="badge franchise">পুরনো রুট — ফ্র্যাঞ্চাইজিতে বদলে গেছে</span>';
  else if(m.status==='uncertain' && !m.warn) h+='<span class="badge">অবস্থা অনিশ্চিত</span>';
  return h;
}
function womenBannerHtml(sub){
  return '<div class="women-banner"><span class="wb-ico">'+WOMEN_ICO+'</span><span>'
    +'<b>শুধু নারীদের জন্য</b><small>'+esc(sub||'পুরুষ যাত্রী এই বাসে উঠতে পারবেন না')+'</small></span></div>';
}
function busIcoHtml(b){ var m=meta(b); var cls=m.women?'bus-ico women':(m.ac?'bus-ico ac':'bus-ico');
  return '<span class="'+cls+'"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><rect x="4" y="3" width="16" height="14" rx="3"/><path d="M4 10h16M8 21l1.5-4M16 21l-1.5-4"/></svg></span>'; }
function busTypeOk(b,type){
  var m=meta(b);
  if(type==='ac') return !!m.ac;
  if(type==='women') return !!m.women;
  if(type==='franchise') return !!m.franchise;
  if(type==='normal') return !m.ac && !m.women;
  return true;
}
/* দূরের মহাসড়ক অংশে স্টপেজের ফাঁক অনেক বড় — সেসব ফাঁকের আনুমানিক কিমি।
   শহরের ভেতরে প্রতি স্টপেজ-ফাঁক গড়ে ০.৮২ কিমি ধরা হয়। */
function stopDistKm(a,b){
  var A=STOP_COORDS[a],B=STOP_COORDS[b]; if(!A||!B) return null;
  var p1=A[0]*Math.PI/180,p2=B[0]*Math.PI/180,dp=(B[0]-A[0])*Math.PI/180,dl=(B[1]-A[1])*Math.PI/180;
  var h=Math.sin(dp/2)*Math.sin(dp/2)+Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)*Math.sin(dl/2);
  return 2*6371*Math.asin(Math.sqrt(h));
}
function gapKm(a,b){
  var g=GAP_KM[a+'|'+b]||GAP_KM[b+'|'+a];
  if(g) return g;
  var d=stopDistKm(a,b);
  if(d!==null) return Math.max(0.35,d*1.3); /* সোজা দূরত্ব থেকে রাস্তার আনুমানিক দূরত্ব */
  if(FAR_ZONE[a]||FAR_ZONE[b]) return 2.5;
  return 0.82;
}
/* sparse/partial রুট স্বয়ংক্রিয়ভাবে চিহ্নিত: বড় ফাঁক বা কম স্টপেজে লম্বা রুট */
BUSES.forEach(function(b){
  var m=b[3]||(b[3]={});
  if(m.partial || m.flat) return;
  var sparse=false;
  for(var k=0;k<b[2].length-1;k++){
    var d=stopDistKm(b[2][k],b[2][k+1]);
    if(d!==null && d>2.6 && !GAP_KM[b[2][k]+'|'+b[2][k+1]] && !GAP_KM[b[2][k+1]+'|'+b[2][k]]) sparse=true;
  }
  if(b[2].length<=7 && m.km && m.km>=9) sparse=true;
  if(sparse) m.partial=1;
});
function estimate(intervals,bus,seg){
  var m=bus?meta(bus):{};
  var km;
  if(seg && seg.length>1 && !(bus[2].length===2 && m.km)){
    /* সব রুটেই স্টপেজের আসল ফাঁক ধরে দূরত্ব — sparse রুটে ০.৮২ কিমি/স্টপেজ নয় */
    km=0;
    for(var k=0;k<seg.length-1;k++) km+=gapKm(seg[k],seg[k+1]);
    if(m.km && bus[2].length>1){
      /* জানা মোট দৈর্ঘ্য থাকলে অনুপাতে মিলিয়ে নেওয়া, তবে ফাঁকের হিসাব থেকে বেশি সরানো নয় */
      var scaled=m.km*intervals/(bus[2].length-1);
      km=m.partial?Math.max(km,scaled):(km+scaled)/2;
    }
  } else if(m.km && bus[2].length>1) {
    km=m.km*intervals/(bus[2].length-1);
  } else {
    km=intervals*0.82;
  }
  var fare,student;
  if(m.flat){ fare=m.flat; student=m.flatStudent||null; }
  else if(m.fareSort){ fare=m.fareSort; student=null; }
  else if(m.ac){ fare=Math.max(25,Math.round(km*6)); student=null; }
  else if(m.inter){ fare=Math.max(10,Math.round(km*2.40)); student=null; }
  else if(m.minibus){ fare=Math.max(10,Math.round(km*2.60)); student=Math.max(10,Math.round(fare/2)); }
  else { fare=Math.max(MIN_FARE,Math.round(km*RATE)); student=Math.max(10,Math.round(fare/2)); } /* ছাত্র হলেও সর্বনিম্ন ভাড়া ৳১০ */
  /* পিংক বাসের বর্তমান ভাড়া ও ছাত্র-ছাড় নিশ্চিত নয়; এলিভেটেড এক্সপ্রেসওয়ের ভাড়া চার্ট অনুযায়ী */
  if(m.women || m.fareUncertain) student=null;
  var lo,hi;
  if(m.expressway){ lo=Math.round(km*1.8+5); hi=Math.round(km*2.8+10); }
  else { lo=Math.round(km*3+5); hi=Math.round(km*5+12); }
  if(m.partial){ lo=Math.round(lo*0.9); hi=Math.round(hi*1.25); }
  /* ভাড়া কখনোই হুবহু নয় — অনিশ্চিত ধরনে পরিসর (range) */
  var fareLo=fare,fareHi=fare;
  if(m.women){ fareLo=Math.max(10,Math.round(fare*0.9)); fareHi=Math.max(fareLo+5,Math.round(fare*1.6)); }
  else if(m.ac && !m.flat){ fareLo=fare; fareHi=Math.round(fare*1.4); }
  else if(m.expressway || m.fareUncertain){ fareLo=Math.max(10,Math.round(fare*0.8)); fareHi=Math.round(fare*1.5); }
  else if(m.partial){ fareLo=Math.max(10,Math.round(fare*0.8)); fareHi=Math.round(fare*1.35); }
  return {km:km,fare:fare,fareLo:fareLo,fareHi:fareHi,student:student,lo:lo,hi:hi};
}
function segOf(bus,i,j){
  return i<j ? bus[2].slice(i,j+1) : bus[2].slice(j,i+1).reverse();
}
function fareLabel(est,bus){
  var m=bus?meta(bus):{};
  if(m.fareText) return 'প্রায় '+m.fareText;
  if(m.flat) return 'প্রায় '+taka(m.flat);
  if(est.fareHi>est.fareLo) return taka(est.fareLo)+'–'+bnNum(est.fareHi);
  return 'প্রায় '+taka(est.fare);
}
function fareTotalLabel(legs){
  var lo=0,hi=0;
  legs.forEach(function(l){ lo+=l.est.fareLo; hi+=l.est.fareHi; });
  return hi>lo ? taka(lo)+'–'+bnNum(hi) : 'প্রায় '+taka(lo);
}
function fareSub(bus){
  var m=bus?meta(bus):{};
  if(m.women) return 'পিংক ভাড়া নিশ্চিত নয় — শুধু ধারণা, উঠে জিজ্ঞেস করুন';
  if(m.fareUncertain || m.expressway) return 'ভাড়া চার্ট অনুযায়ী — শুধু ধারণা, উঠে জিজ্ঞেস করুন';
  if(m.ac) return 'এসি ভাড়া অপারেটর ঠিক করে — শুধু ধারণা, উঠে জিজ্ঞেস করুন';
  if(m.flat) return 'একদর বলে জানা যায় — শুধু ধারণা';
  if(m.fareText) return 'ভাড়া সূত্রভেদে আলাদা — শুধু ধারণা';
  if(m.partial) return 'শুধু প্রধান স্টপেজ জানা — ভাড়া শুধু ধারণা';
  if(m.inter) return 'আন্তঃজেলা হার — ভাড়া শুধু ধারণা';
  return 'ভাড়া আনুমানিক — শুধু ধারণা';
}
function fmtTime(lo,hi){
  function f(m){ return m>=60 ? bnNum(Math.floor(m/60))+' ঘণ্টা'+(m%60?' '+bnNum(m%60)+' মিনিট':'') : bnNum(m)+' মিনিট'; }
  return f(lo)+' – '+f(hi);
}
function taka(n){ return '৳'+bnNum(n); }

/* ===== স্বয়ংক্রিয় সাজেশন ===== */
function isBareBashundhara(query){
  var q=norm(query);
  return q===norm('বসুন্ধরা') || q==='bashundhara';
}
/* একই নামে একাধিক আলাদা জায়গা থাকলে চুপচাপ একটা ধরে না নিয়ে বেছে নিতে বলা হবে */
var AMBIGUOUS=[
 {names:['বসুন্ধরা','bashundhara'],label:'বসুন্ধরা',options:[
   {label:'বসুন্ধরা সিটি (পান্থপথ)',stop:'',near:'পান্থপথ',areaLabel:'বসুন্ধরা সিটি'},
   {label:'বসুন্ধরা আবাসিক এলাকা',stop:'Bashundhara',near:'বসুন্ধরা',areaLabel:''}]},
 {names:['ঢাকা','dhaka'],label:'ঢাকা',options:[
   {label:'পুরান ঢাকা এলাকার সব স্টপেজ',stop:'',near:'সদরঘাট, গুলিস্তান, বকশী বাজার …',areaLabel:'পুরান ঢাকা'},
   {label:'ঢাকা বিশ্ববিদ্যালয়',stop:'Shahbag',near:'শাহবাগ',areaLabel:''},
   {label:'ঢাকা মেডিকেল',stop:'Bakshi Bazar',near:'বকশী বাজার',areaLabel:''},
   {label:'ঢাকা উদ্যান (মিরপুর)',stop:'Dhaka Uddan',near:'ঢাকা উদ্যান',areaLabel:''},
   {label:'ঢাকা ইপিজেড (আশুলিয়া)',stop:'Dhaka EPZ',near:'ঢাকা ইপিজেড',areaLabel:''}]},
 {names:['তালতলা','taltola'],label:'তালতলা',options:[
   {label:'তালতলা (আগারগাঁওয়ের কাছে)',stop:'Taltola',near:'তালতলা',areaLabel:''},
   {label:'তালতলা, খিলগাঁও',stop:'Taltola, Khilgaon',near:'তালতলা, খিলগাঁও',areaLabel:''}]}
];
function ambiguousFor(query){
  var q=norm(query);
  for(var k=0;k<AMBIGUOUS.length;k++){
    if(AMBIGUOUS[k].names.some(function(n){return norm(n)===q;})) return AMBIGUOUS[k];
  }
  return null;
}
function suggestionsFor(query){
  var q=(query||'').trim(), out=[];
  if(!q) return [];
  /* “বসুন্ধরা”, “ঢাকা”, “তালতলা” — এক নামে একাধিক জায়গা, আলাদা করে বেছে নিতে হবে */
  var amb=ambiguousFor(q);
  if(amb){
    return amb.options.map(function(o){
      return {score:-2,stop:o.stop,label:o.label,sub:'',near:o.near,areaLabel:o.areaLabel};
    });
  }
  if(q && typeof AREA_ALIASES!=='undefined'){
    AREA_ALIASES.forEach(function(a){
      /* “উত্তরা সেক্টর” লিখলে সাধারণ “উত্তরা” এলাকার সাজেশন দ্বিতীয়বার নয় */
      if((norm(q)===norm('উত্তরা সেক্টর')||norm(q)==='uttara sector') && a.label==='উত্তরা') return;
      if(!/[0-9]/.test(norm(q)) && a.names.some(function(n){return norm(n).indexOf(norm(q))===0 || norm(q).indexOf(norm(n))===0;})){
        out.push({score:-1,stop:'',label:a.label+' এলাকার সব স্টপেজ',sub:'',near:a.stops.slice(0,4).map(bnStop).join(', ')+' …',areaLabel:a.names[0]});
      }
    });
  }
  ALL_STOPS.forEach(function(s){
    var sc=q?stopScore(q,s):5;
    if(sc>-1) out.push({score:sc,stop:s,label:bnStop(s),sub:s,near:null});
  });
  if(q) PLACES.forEach(function(p){
    var s1=matchScore(q,p[0]),s2=matchScore(q,p[1]);
    var sc=s1<0?s2:(s2<0?s1:Math.min(s1,s2));
    if(sc>-1 && sc<=3) out.push({score:sc+0.5,stop:p[2],label:p[0],sub:p[1],near:bnStop(p[2])});
  });
  out.sort(function(a,b){ return a.score-b.score || a.label.length-b.label.length; });
  /* একই স্টপেজের জায়গা-সাজেশন আলাদা রাখা, হুবহু ডুপ্লিকেট বাদ */
  var seen={},res=[];
  out.forEach(function(o){
    var k=o.label+'|'+o.stop;
    if(!seen[k]){seen[k]=1;res.push(o);}
  });
  return res.slice(0,10);
}
function setupCombo(inputId,boxId){
  var input=document.getElementById(inputId),box=document.getElementById(boxId);
  var activeIdx=-1,currentList=[];
  input.setAttribute('role','combobox');
  input.setAttribute('aria-autocomplete','list');
  input.setAttribute('aria-expanded','false');
  input.setAttribute('aria-controls',boxId);
  function close(){
    box.className='suggest'; box.innerHTML=''; activeIdx=-1; currentList=[];
    input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant');
  }
  function choose(o){
    if(o.areaLabel){ input.value=o.areaLabel; input.removeAttribute('data-stop'); close(); return; }
    input.value=o.near ? o.label+' (কাছের স্টপেজ: '+o.near+')' : o.label;
    if(o.stop) input.setAttribute('data-stop',o.stop); else input.removeAttribute('data-stop');
    close();
  }
  function paintActive(){
    Array.prototype.forEach.call(box.querySelectorAll('button[data-v]'),function(btn,k){
      btn.className=(k===activeIdx?'active':'');
      btn.setAttribute('aria-selected',k===activeIdx?'true':'false');
      if(k===activeIdx){
        input.setAttribute('aria-activedescendant',btn.id);
        btn.scrollIntoView({block:'nearest'});
      }
    });
    if(activeIdx<0) input.removeAttribute('aria-activedescendant');
  }
  function render(){
    /* খালি ঘরে চাপ দিলে অর্থহীন তালিকা খুলবে না */
    if(!input.value.trim()){ close(); return; }
    var list=suggestionsFor(input.value);
    currentList=list; activeIdx=-1;
    if(!list.length){
      box.innerHTML='<button type="button" disabled><span>এই নামে জায়গা পাওয়া যায়নি — বানান দেখুন বা কাছের বড় স্টপেজের নাম লিখুন</span></button>';
      box.className='suggest open'; input.setAttribute('aria-expanded','true'); return;
    }
    if(list.length===1 && norm(list[0].label)===norm(input.value)){ close(); return; }
    box.innerHTML=list.map(function(o,k){
      return '<button type="button" role="option" aria-selected="false" id="'+boxId+'-opt-'+k+'" data-v="'+esc(o.label)+'" data-stop="'+esc(o.stop)+'" data-near="'+esc(o.near||'')+'" data-area="'+esc(o.areaLabel||'')+'"><span class="dot"></span><span>'
        +esc(o.label)
        +(o.near?'<span class="near">'+(o.areaLabel?'স্টপেজ: ':'কাছের স্টপেজ: ')+esc(o.near)+'</span>':'')
        +'</span></button>';
    }).join('');
    box.className='suggest open';
    input.setAttribute('aria-expanded','true');
    Array.prototype.forEach.call(box.querySelectorAll('button[data-v]'),function(btn,k){
      btn.addEventListener('mousedown',function(e){
        e.preventDefault();
        choose(currentList[k]);
      });
    });
  }
  input.addEventListener('input',function(){ input.removeAttribute('data-stop'); render(); });
  input.addEventListener('focus',function(){
    Array.prototype.forEach.call(document.querySelectorAll('.suggest'),function(s){s.className='suggest';});
    render();
  });
  input.addEventListener('blur',function(){ setTimeout(close,150); });
  input.addEventListener('keydown',function(e){
    var open=box.className.indexOf('open')>-1 && currentList.length;
    if(e.key==='ArrowDown' || e.key==='ArrowUp'){
      e.preventDefault();
      if(!open){ render(); return; }
      activeIdx=e.key==='ArrowDown'
        ? (activeIdx+1)%currentList.length
        : (activeIdx-1+currentList.length)%currentList.length;
      paintActive();
    } else if(e.key==='Escape'){
      if(open){ e.preventDefault(); close(); }
    } else if(e.key==='Enter'){
      if(open && activeIdx>-1){ e.preventDefault(); choose(currentList[activeIdx]); }
      else { close(); doSearch(); }
    }
  });
}
setupCombo('fromInput','fromSuggest');
setupCombo('toInput','toSuggest');

/* জনপ্রিয় জায়গার বোতাম */
var chipsEl=document.getElementById('chips');
POPULAR.forEach(function(p){
  var b=document.createElement('button');
  b.className='chip'; b.type='button'; b.textContent=bnStop(p);
  b.addEventListener('click',function(){
    var f=document.getElementById('fromInput'),t=document.getElementById('toInput');
    if(!f.value.trim() || norm(f.value)===norm(bnStop(p))){ f.value=bnStop(p); f.setAttribute('data-stop',p); }
    else { t.value=bnStop(p); t.setAttribute('data-stop',p); }
    if(f.value.trim() && t.value.trim() && norm(f.value)!==norm(t.value)) doSearch();
    else (f.value.trim()?t:f).focus();
  });
  chipsEl.appendChild(b);
});

/* ===== এই ডিভাইসে সেভ থাকে (localStorage): আগের খোঁজ, পছন্দের রুট, থিম =====
   Private mode / storage বন্ধ থাকলে চুপচাপ আগের মতোই সেশনে চলবে। */
var BB_KEYS={recent:'busbondhu.recent.v1',favorites:'busbondhu.favorites.v1',
  theme:'busbondhu.theme.v1',installDismissed:'busbondhu.installDismissedAt.v1'};
function bbStoreGet(key){
  try{ return window.localStorage.getItem(key); }catch(e){ return null; }
}
function bbStoreSet(key,value){
  try{ window.localStorage.setItem(key,value); }catch(e){ /* storage na thakle session-ei cholbe */ }
}
function bbLoadPairs(key,limit){
  var raw=bbStoreGet(key),out=[],seen={};
  if(!raw) return out;
  try{
    var parsed=JSON.parse(raw);
    if(!Array.isArray(parsed)) return out;
    parsed.forEach(function(r){
      if(!Array.isArray(r)||r.length!==2) return;
      if(typeof r[0]!=='string'||typeof r[1]!=='string') return;
      if(!STOP_SET[r[0]]||!STOP_SET[r[1]]||r[0]===r[1]) return;
      var id=r[0]+'\u0001'+r[1];
      if(seen[id]) return;
      seen[id]=1; out.push([r[0],r[1]]);
    });
  }catch(e){ return []; }
  return out.slice(0,limit);
}
function bbSavePairs(key,pairs){ bbStoreSet(key,JSON.stringify(pairs)); }

/* আগের খোঁজ (এই ডিভাইসে সেভ থাকে) */
var recent=bbLoadPairs(BB_KEYS.recent,4);
function renderRecent(){
  var el=document.getElementById('recentChips');
  if(!recent.length){ el.style.display='none'; return; }
  el.style.display='flex';
  el.innerHTML='<span>আগের খোঁজ (এই ডিভাইসে সেভ থাকে):</span>';
  recent.forEach(function(r){
    var b=document.createElement('button');
    b.className='chip'; b.type='button'; b.textContent=bnStop(r[0])+' → '+bnStop(r[1]);
    b.addEventListener('click',function(){
      var f=document.getElementById('fromInput'),t=document.getElementById('toInput');
      f.value=bnStop(r[0]); f.setAttribute('data-stop',r[0]);
      t.value=bnStop(r[1]); t.setAttribute('data-stop',r[1]);
      doSearch();
    });
    el.appendChild(b);
  });
}

var favorites=bbLoadPairs(BB_KEYS.favorites,6);
function renderFavorites(){
  var el=document.getElementById('favChips');
  if(!favorites.length){ el.style.display='none'; return; }
  el.style.display='flex';
  el.innerHTML='<span>পছন্দের রুট (এই ডিভাইসে সেভ থাকে):</span>';
  favorites.forEach(function(r){
    var b=document.createElement('button');
    b.className='chip'; b.type='button'; b.textContent='★ '+bnStop(r[0])+' → '+bnStop(r[1]);
    b.addEventListener('click',function(){
      var f=document.getElementById('fromInput'),t=document.getElementById('toInput');
      f.value=bnStop(r[0]); f.setAttribute('data-stop',r[0]);
      t.value=bnStop(r[1]); t.setAttribute('data-stop',r[1]);
      doSearch();
    });
    el.appendChild(b);
  });
}
renderRecent();
renderFavorites();
document.getElementById('swapBtn').addEventListener('click',function(){
  var f=document.getElementById('fromInput'),t=document.getElementById('toInput');
  var tmp=f.value; f.value=t.value; t.value=tmp;
  var ts=f.getAttribute('data-stop');
  if(t.getAttribute('data-stop')) f.setAttribute('data-stop',t.getAttribute('data-stop')); else f.removeAttribute('data-stop');
  if(ts) t.setAttribute('data-stop',ts); else t.removeAttribute('data-stop');
  if(f.value.trim() && t.value.trim()) doSearch();
});
document.getElementById('searchBtn').addEventListener('click',doSearch);

/* ===== আমার কাছের স্টপেজ (live location) =====
   অবস্থান শুধু এই ডিভাইসেই হিসাব হয় — কোথাও সেভ বা পাঠানো হয় না।
   STOP_COORDS আনুমানিক, তাই দূরত্বও আনুমানিক বলে দেখানো হয়। */
/* NEAREST-PURE-BEGIN (Node test-e ei ongsho alada kore chalano hoy) */
function haversineKm(lat,lon,coord){
  var p1=lat*Math.PI/180,p2=coord[0]*Math.PI/180;
  var dp=(coord[0]-lat)*Math.PI/180,dl=(coord[1]-lon)*Math.PI/180;
  var h=Math.sin(dp/2)*Math.sin(dp/2)+Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)*Math.sin(dl/2);
  return 2*6371*Math.asin(Math.min(1,Math.sqrt(h)));
}
function nearestStops(lat,lon,limit){
  var out=[];
  Object.keys(STOP_COORDS).forEach(function(stop){
    if(!STOP_SET[stop]) return; /* shudhu asol bus stoppage-i, metro pin na */
    out.push({stop:stop,km:haversineKm(lat,lon,STOP_COORDS[stop])});
  });
  out.sort(function(a,b){ return a.km-b.km; });
  return out.slice(0,limit||5);
}
function fmtDistBn(km){
  if(km<1) return 'প্রায় '+bnNum(Math.max(10,Math.round(km*1000/10)*10))+' মিটার';
  if(km<10) return 'প্রায় '+bnNum(km.toFixed(1))+' কিমি';
  return 'প্রায় '+bnNum(Math.round(km))+' কিমি';
}
/* NEAREST-PURE-END */
var mapUserLayer=null;
function mapShowUser(lat,lon,accuracyM,center){
  if(!mapObj || typeof L==='undefined') return;
  if(!mapUserLayer) mapUserLayer=L.layerGroup().addTo(mapObj);
  mapUserLayer.clearLayers();
  if(accuracyM && isFinite(accuracyM))
    L.circle([lat,lon],{radius:Math.min(Math.max(accuracyM,25),600),color:'#1a73e8',
      weight:1.5,fillColor:'#1a73e8',fillOpacity:.14}).addTo(mapUserLayer);
  L.marker([lat,lon],{icon:L.divIcon({className:'map-dot-wrap',
      html:'<span class="map-user-dot"></span>',iconSize:[20,20],iconAnchor:[10,10]}),
    keyboard:false,title:'আপনি এখানে (আনুমানিক)'})
    .bindPopup('<div class="map-pop-name">আপনি এখানে</div>'
      +'<div class="map-pop-type">অবস্থান আনুমানিক — শুধু এই ডিভাইসে দেখানো হচ্ছে</div>')
    .addTo(mapUserLayer);
  if(center) mapObj.setView([lat,lon],Math.max(mapObj.getZoom(),14));
}
function nearSetStatus(html){
  var panel=document.getElementById('nearPanel');
  panel.hidden=false;
  document.getElementById('nearBtn').setAttribute('aria-expanded','true');
  document.getElementById('nearStatus').innerHTML=html;
}
function nearPickStop(stop,btn){
  var f=document.getElementById('fromInput'),t=document.getElementById('toInput');
  f.value=bnStop(stop); f.setAttribute('data-stop',stop);
  if(typeof syncClearBtns==='function') syncClearBtns();
  Array.prototype.forEach.call(document.querySelectorAll('.near-stop'),function(b){
    b.className='near-stop'+(b===btn?' picked':'');
  });
  var tStop=inputStop(t);
  if(t.value.trim() && tStop && tStop!==stop){ doSearch(); return; }
  if(t.value.trim() && tStop===stop){
    nearSetStatus('<b>'+esc(bnStop(stop))+'</b> “কোথা থেকে” ঘরে বসানো হয়েছে — কিন্তু গন্তব্যও একই জায়গা দেওয়া আছে। এবার আলাদা গন্তব্য লিখুন।');
  }else{
    nearSetStatus('<b>'+esc(bnStop(stop))+'</b> “কোথা থেকে” ঘরে বসানো হয়েছে। এবার কোথায় যাবেন লিখুন।');
  }
  document.getElementById('searchCard').scrollIntoView({behavior:'smooth',block:'start'});
  setTimeout(function(){ t.focus(); },450);
}
function nearRender(lat,lon,accuracyM){
  var list=nearestStops(lat,lon,5);
  var far=list.length && list[0].km>25;
  var accTxt=(accuracyM && isFinite(accuracyM) && accuracyM>150)
    ? ' ফোনের অবস্থান খুব নিখুঁত নয় (প্রায় '+bnNum(Math.round(accuracyM))+' মিটার এদিক-ওদিক হতে পারে), তাই কাছের কয়েকটি স্টপেজই দেখে নিন।' : '';
  nearSetStatus(far
    ? 'মনে হচ্ছে আপনি <b>ঢাকার বাইরে</b> আছেন — সবচেয়ে কাছের স্টপেজটিও '+fmtDistBn(list[0].km)+' দূরে। তবু ঢাকার সবচেয়ে কাছের স্টপেজগুলো নিচে দিলাম।'+accTxt
    : 'আপনার সবচেয়ে কাছের স্টপেজগুলো (অবস্থান আনুমানিক):'+accTxt);
  var box=document.getElementById('nearList');
  box.innerHTML='';
  list.forEach(function(item){
    var b=document.createElement('button');
    b.type='button'; b.className='near-stop';
    b.innerHTML='<span class="ns-pin"><svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg></span>'
      +'<span class="ns-main"><span class="ns-name">'+esc(bnStop(item.stop))+'</span>'
      +'<span class="ns-dist">'+fmtDistBn(item.km)+' দূরে (আনুমানিক)</span></span>'
      +'<span class="ns-go">এখান থেকে যাব →</span>';
    b.addEventListener('click',function(){ nearPickStop(item.stop,b); });
    box.appendChild(b);
  });
  /* Dhaka-r baire hole map Dhaka theke sorano hoy na */
  mapShowUser(lat,lon,accuracyM,!far);
}
(function(){
  var btn=document.getElementById('nearBtn');
  if(!btn) return;
  var busy=false;
  btn.addEventListener('click',function(){
    if(busy) return;
    document.getElementById('nearList').innerHTML='';
    if(!('geolocation' in navigator) || !navigator.geolocation){
      nearSetStatus('দুঃখিত — এই ব্রাউজারে অবস্থান (লোকেশন) সুবিধা নেই। উপরে নিজে স্টপেজের নাম লিখে খুঁজুন, অথবা মানচিত্রে পিনে চাপ দিন।');
      return;
    }
    busy=true; btn.disabled=true;
    btn.innerHTML='<span class="near-spin" aria-hidden="true"></span><span>আপনার অবস্থান খুঁজছি…</span>';
    nearSetStatus('অবস্থান খোঁজা হচ্ছে… ব্রাউজার অনুমতি চাইলে <b>“Allow / অনুমতি দিন”</b> চাপুন। অবস্থান শুধু এই ডিভাইসেই থাকবে।');
    function done(){
      busy=false; btn.disabled=false;
      btn.innerHTML='<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/></svg><span>আমার কাছের স্টপেজ</span>';
    }
    navigator.geolocation.getCurrentPosition(function(pos){
      done();
      nearRender(pos.coords.latitude,pos.coords.longitude,pos.coords.accuracy);
    },function(err){
      done();
      if(err && err.code===1)
        nearSetStatus('অবস্থানের অনুমতি দেওয়া হয়নি, তাই কাছের স্টপেজ দেখানো যাচ্ছে না। চাইলে ব্রাউজারের সেটিংসে এই সাইটের জন্য লোকেশন অনুমতি দিয়ে আবার চাপুন — অথবা উপরে নিজে স্টপেজের নাম লিখে খুঁজুন।');
      else if(err && err.code===3)
        nearSetStatus('অবস্থান খুঁজতে অনেক সময় লাগছে (টাইমআউট)। খোলা জায়গায় গিয়ে বা ফোনের লোকেশন (GPS) চালু করে আবার চেষ্টা করুন — অথবা উপরে নিজে স্টপেজের নাম লিখে খুঁজুন।');
      else
        nearSetStatus('এই মুহূর্তে আপনার অবস্থান পাওয়া যাচ্ছে না। ফোনের লোকেশন (GPS) চালু আছে কিনা দেখে আবার চেষ্টা করুন — অথবা উপরে নিজে স্টপেজের নাম লিখে খুঁজুন।');
    },{enableHighAccuracy:true,timeout:10000,maximumAge:60000});
  });
})();

function inputStop(input){
  var ds=input.getAttribute('data-stop');
  if(ds && STOP_SET[ds]) return ds;
  return resolveStop(input.value);
}
/* এলাকার নাম লিখলে সেই এলাকার সব স্টপেজ থেকে খোঁজা হবে */
function inputStops(input){
  var ds=input.getAttribute('data-stop');
  if(ds && STOP_SET[ds]) return {stops:[ds],label:bnStop(ds),area:null};
  /* এক নামে একাধিক জায়গা হলে চুপচাপ একদিকে না গিয়ে বেছে নিতে বলা হবে */
  var amb=ambiguousFor(input.value);
  if(amb) return {choice:true,stops:[],label:amb.label,area:null,options:amb.options};
  var q=norm(input.value);
  for(var k=0;k<AREA_ALIASES.length;k++){
    var a=AREA_ALIASES[k];
    if(a.names.some(function(n){return norm(n)===q;})){
      return {stops:a.stops.filter(function(s){return STOP_SET[s];}),label:a.label,area:a};
    }
  }
  var s=resolveStop(input.value);
  return s?{stops:[s],label:bnStop(s),area:null}:null;
}
function nearestSuggestions(query){
  var scored=[];
  ALL_STOPS.forEach(function(s){
    var d=Math.min(editDist(norm(query),norm(s)),editDist(norm(query),norm(bnStop(s))));
    scored.push({s:s,d:d});
  });
  scored.sort(function(a,b){return a.d-b.d;});
  return scored.slice(0,5).map(function(x){return x.s;});
}

function doSearch(){
  if(typeof syncClearBtns==='function') syncClearBtns();
  var fIn=document.getElementById('fromInput'),tIn=document.getElementById('toInput');
  var fromTxt=fIn.value.trim(),toTxt=tIn.value.trim();
  var err=document.getElementById('errMsg');
  err.style.display='none';
  if(!fromTxt || !toTxt){
    err.textContent='আগে “কোথা থেকে” আর “কোথায় যাবেন” — দুই জায়গার নাম লিখুন।';
    err.style.display='block'; return;
  }
  var fromInfo=inputStops(fIn),toInfo=inputStops(tIn);
  if((fromInfo && fromInfo.choice) || (toInfo && toInfo.choice)){
    var ch=(fromInfo && fromInfo.choice)?fromInfo:toInfo;
    err.innerHTML='“'+esc(ch.label)+'” নামে একাধিক আলাদা জায়গা আছে — '
      +ch.options.map(function(o){return '<b>'+esc(o.label)+'</b>';}).join(', ')
      +'। নাম লেখার সময় আসা তালিকা থেকে যেকোনো একটি বেছে নিন।';
    err.style.display='block';
    var chIn=(fromInfo && fromInfo.choice)?fIn:tIn;
    chIn.focus();
    chIn.dispatchEvent(new Event('input'));
    return;
  }
  if(!fromInfo || !toInfo){
    var bad=!fromInfo?fromTxt:toTxt;
    var near=nearestSuggestions(bad);
    err.innerHTML='“'+esc(bad)+'” নামে কোনো স্টপেজ আমাদের তালিকায় নেই। কাছাকাছি নাম হতে পারে: '
      +near.map(function(s){return '<b>'+esc(bnStop(s))+'</b>';}).join(', ')
      +' — এর যেকোনো একটি লিখে আবার খুঁজুন, অথবা কাছের বড় স্টপেজের নাম দিন।';
    err.style.display='block'; return;
  }
  var from=fromInfo.stops[0],to=toInfo.stops[0];
  if(fromInfo.stops.length===1 && toInfo.stops.length===1 && from===to){
    err.textContent='দুই জায়গা একই দিয়েছেন ('+bnStop(from)+') — আলাদা জায়গা লিখুন।';
    err.style.display='block'; return;
  }
  /* আগের খোঁজে যোগ */
  recent=recent.filter(function(r){return !(r[0]===from&&r[1]===to);});
  recent.unshift([from,to]); recent=recent.slice(0,4); bbSavePairs(BB_KEYS.recent,recent); renderRecent();

  var results=[],seenRes={};
  fromInfo.stops.forEach(function(fStop){
    toInfo.stops.forEach(function(tStop){
      if(fStop===tStop) return;
      BUSES.forEach(function(b,idx){
        var i=findStopIdx(b[2],fStop),j=findStopIdx(b[2],tStop);
        if(i>-1 && j>-1 && i!==j){
          var intervals=Math.abs(j-i);
          var cand={bus:b,idx:idx,i:i,j:j,intervals:intervals,est:estimate(intervals,b,segOf(b,i,j))};
          var key=idx+'|'+fStop+'|'+tStop;
          if(!seenRes[key]){seenRes[key]=1;results.push(cand);}
        }
      });
    });
  });
  /* একই বাস এলাকার একাধিক স্টপেজে থামলে সবচেয়ে কম ভাড়ারটাই রাখা */
  var bestByBus={};
  results.forEach(function(r){
    if(!bestByBus[r.idx] || r.est.fare<bestByBus[r.idx].est.fare) bestByBus[r.idx]=r;
  });
  results=Object.keys(bestByBus).map(function(k){return bestByBus[k];});
  lastSearch={from:from,to:to,fromInfo:fromInfo,toInfo:toInfo,results:results};
  var sec=document.getElementById('results');
  sec.style.display='block';
  document.getElementById('resultTitle').textContent=fromInfo.label+' → '+toInfo.label;
  renderResults();
  sec.scrollIntoView({behavior:'smooth',block:'start'});
}

var lastSearch=null, resultType='all';
function renderResults(){
  if(!lastSearch) return;
  var from=lastSearch.from,to=lastSearch.to;
  var sortBy=document.getElementById('sortSel').value;
  var results=lastSearch.results.filter(function(r){return busTypeOk(r.bus,resultType);});
  results.sort(function(a,b){
    var sr=statusRank(a.bus)-statusRank(b.bus); if(sr) return sr;
    if(sortBy==='time') return a.est.lo-b.est.lo || a.est.fare-b.est.fare;
    if(sortBy==='stops') return a.intervals-b.intervals || a.est.fare-b.est.fare;
    return a.est.fare-b.est.fare || a.est.lo-b.est.lo;
  });
  mapShowSearch(results);
  document.getElementById('resultCount').textContent=
    lastSearch.results.length ? bnNum(results.length)+'টি সরাসরি বাস' : 'সরাসরি বাস নেই';
  var pinkTotal=lastSearch.results.filter(function(r){return !!meta(r.bus).women;}).length;
  var genTotal=lastSearch.results.length-pinkTotal;
  var routeLabel=(lastSearch.fromInfo?lastSearch.fromInfo.label:bnStop(from))+' → '+(lastSearch.toInfo?lastSearch.toInfo.label:bnStop(to));
  var sumEl=document.getElementById('resultSummary');
  sumEl.className='result-summary show';
  sumEl.innerHTML=''
    +(lastSearch.results.length
      ? '<span>সবার জন্য <b>'+bnNum(genTotal)+'টি</b>'
        +(pinkTotal?' · <span class="rs-note">♀ শুধু নারীদের পিংক '+bnNum(pinkTotal)+'টি</span>':'')+'</span>'
      : '<span>সরাসরি বাস নেই — বাস বদলে যাওয়ার পরিকল্পনা নিচে দেওয়া হলো।</span>');
  document.getElementById('ssRoute').textContent=routeLabel;
  document.getElementById('ssCount').textContent=lastSearch.results.length
    ? 'সরাসরি '+bnNum(lastSearch.results.length)+'টি বাস'+(pinkTotal?' · পিংক '+bnNum(pinkTotal)+'টি শুধু নারীদের':'')
    : 'সরাসরি বাস নেই';
  if(typeof syncSticky==='function') syncSticky();
  var body=document.getElementById('resultBody');
  var areaNote='';
  if(lastSearch.fromInfo && lastSearch.fromInfo.area)
    areaNote+='<div class="empty" style="margin-bottom:12px"><b>'+esc(lastSearch.fromInfo.label)+' এলাকার সব স্টপেজ থেকে খোঁজা হয়েছে</b> — প্রতিটি কার্ডে কোন স্টপেজ থেকে উঠবেন তা লেখা আছে।'
      +(lastSearch.fromInfo.area.walk?' '+esc(lastSearch.fromInfo.area.walk):'')+'</div>';
  if(lastSearch.toInfo && lastSearch.toInfo.area)
    areaNote+='<div class="empty" style="margin-bottom:12px"><b>'+esc(lastSearch.toInfo.label)+' এলাকার সব স্টপেজে নামার বাস খোঁজা হয়েছে</b> — প্রতিটি কার্ডে কোন স্টপেজে নামবেন তা লেখা আছে।'
      +(lastSearch.toInfo.area.walk?' '+esc(lastSearch.toInfo.area.walk):'')+'</div>';
  if(lastSearch.results.length && !results.length){
    var typeName=resultType==='ac'?'এসি':(resultType==='women'?'নারীদের পিংক':'সাধারণ');
    body.innerHTML=areaNote
      +'<div class="empty" style="margin-bottom:12px">এই ধরনের ('+typeName+') সরাসরি বাস নেই। উপরে <b>সব বাস</b> বেছে নিলে বাকি সরাসরি বাসগুলো দেখতে পারবেন'
      +(resultType==='women'?'। মনে রাখবেন, পিংক বাস <b>শুধু নারী যাত্রীদের জন্য</b> — পুরুষ যাত্রীরা উঠতে পারবেন না':'')
      +'।</div>'
      +noDirectHtml(lastSearch.fromInfo.stops,lastSearch.toInfo.stops,resultType,
        'এই ধরনের সরাসরি বাস নেই।');
    bindCards(body);
    return;
  }
  if(results.length){
    var general=results.filter(function(r){return !meta(r.bus).women;});
    var pink=results.filter(function(r){return !!meta(r.bus).women;});
    var cardHtml=function(r,n){
      var stops=r.bus[2],est=r.est,m=meta(r.bus);
      var board=stops[r.i],dest=stops[r.j],mid=[],step=r.j>r.i?1:-1;
      for(var k=r.i+step;k!==r.j;k+=step) mid.push(bnStop(stops[k]));
      var viaTxt=mid.length?'মাঝে: '+mid.slice(0,4).join(', ')+(mid.length>4?' … আরও '+bnNum(mid.length-4)+'টি স্টপেজ':''):'পরের স্টপেজেই নামতে পারবেন';
      return '<div class="card-wrap" style="animation-delay:'+Math.min(n,8)*45+'ms"><button type="button" class="card'+(m.women?' women-card':'')+'" data-bus="'+r.idx+'" data-i="'+r.i+'" data-j="'+r.j+'" aria-label="'+esc(r.bus[0])+(m.women?' — শুধু নারীদের জন্য, পুরুষ যাত্রী উঠতে পারবেন না':'')+'">'
        +(m.women?womenBannerHtml('পিংক বাস — পুরুষ যাত্রী উঠতে পারবেন না · প্রতি রুটে বাস মাত্র একটি'):'')
        +'<div class="card-top">'+busIcoHtml(r.bus)+'<div class="card-name"><div class="bus-name">'+esc(r.bus[0])+'</div><span class="route-state '+(m.status==='current'?'current':m.status==='superseded'?'superseded':'uncertain')+'">'+(m.status==='current'?'চলছে বলে জানা':m.status==='superseded'?'পুরনো রুট':'অবস্থা অনিশ্চিত')+'</span></div>'
        +'<div class="fare"><b>'+fareLabel(est,r.bus)+'</b><small>'+fareSub(r.bus)+'</small></div></div><div class="card-badges">'+badgesHtml(r.bus)+'</div>'
        +'<p class="route-line"><span class="rdot"></span><b>'+esc(bnStop(board))+'</b> <span class="arrow">→</span> <span class="rdot dest"></span><b>'+esc(bnStop(dest))+'</b></p>'
        +'<p class="via">'+esc(viaTxt)+'</p>'
        +'<div class="meta"><span>স্টপেজ: <b>'+bnNum(r.intervals)+'টি</b></span><span>সময়: <b>'+fmtTime(est.lo,est.hi)+'</b></span>'
        +(est.student?'<span>ছাত্র (ধারণা): <b>প্রায় '+taka(est.student)+'</b></span>':(m.ac&&!m.flat?'<span>এসি বাসে ছাত্র ছাড় নেই</span>':(m.inter?'<span>আন্তঃজেলা রুটে ছাত্র ছাড় নেই</span>':(m.women?'<span>ছাত্র ছাড় নিশ্চিত নয়</span>':''))))
        +(m.hours?'<span>সময়সূচি: <b>'+esc(m.hours)+'</b></span>':'')+'</div>'
        +(m.status==='superseded'?'<div class="warn">এই পুরনো রুটটি ফ্র্যাঞ্চাইজি রুটে বদলে গেছে বলে জানা যায় — এখন <b>'+esc(m.supersededBy)+'</b> চলার কথা। পুরনো নামের বাস নাও পেতে পারেন, ওঠার আগে জিজ্ঞেস করে নিন।</div>':'')
        +(m.warn?'<div class="warn">'+esc(m.warn)+'</div>':'')
        +(m.fareUncertain?'<div class="warn">এলিভেটেড এক্সপ্রেসওয়ে দিয়ে যায়। ভাড়া অপারেটর/চার্ট অনুযায়ী — ওঠার আগে জিজ্ঞেস করে নিন।</div>':'')
        +'<div class="card-foot"><span>শেষ মিলিয়ে দেখা: '+esc(m.checked||'উল্লেখ নেই')+'</span><strong>রুট বিস্তারিত →</strong></div>'
        +'</button>'
        +reportBtnHtml({bus:r.bus[0],from:bnStop(board),to:bnStop(dest)})
        +'</div>';
    };
    var gHtml=areaNote;
    if(!general.length && pink.length && resultType!=='women')
      gHtml+='<div class="pink-alert"><b>খেয়াল করুন:</b> এই রুটে সরাসরি বাস শুধু <b>পিংক বাসই</b> আছে — সেটি <b>শুধু নারী যাত্রীদের জন্য</b>, পুরুষ যাত্রীরা উঠতে পারবেন না। পুরুষ যাত্রীদের জন্য নিচে বাস বদলে যাওয়ার পরিকল্পনা দেখুন, অথবা কাছের বড় স্টপেজ থেকে খুঁজুন।</div>'
        +noDirectHtml(lastSearch.fromInfo.stops,lastSearch.toInfo.stops,'normal','পুরুষ যাত্রীদের জন্য বাস বদলে যাওয়ার পরিকল্পনা:');
    if(general.length)
      gHtml+='<div class="group-head"><h3>সবার জন্য বাস</h3><span>'+bnNum(general.length)+'টি</span></div>'
        +'<div class="cards">'+general.map(cardHtml).join('')+'</div>';
    if(pink.length)
      gHtml+='<div class="group-head pink"><h3>♀ শুধু নারীদের পিংক বাস</h3><span>'+bnNum(pink.length)+'টি</span></div>'
        +'<p class="group-note">এই বাসগুলোতে <b>শুধু নারী যাত্রীরা</b> উঠতে পারবেন — পুরুষ যাত্রীরা উঠতে পারবেন না। চালক ও কন্ডাক্টরও নারী, আর প্রতি রুটে বাস মাত্র একটি বলে অপেক্ষা বেশি হতে পারে।</p>'
        +'<div class="cards">'+pink.map(cardHtml).join('')+'</div>';
    body.innerHTML=gHtml;
  } else {
    body.innerHTML=areaNote+noDirectHtml(lastSearch.fromInfo.stops,lastSearch.toInfo.stops,resultType);
  }
  bindCards(body);
}
document.getElementById('sortSel').addEventListener('change',renderResults);
Array.prototype.forEach.call(document.querySelectorAll('#typeSeg button'),function(btn){
  btn.addEventListener('click',function(){
    Array.prototype.forEach.call(document.querySelectorAll('#typeSeg button'),function(x){x.className='';});
    btn.className='on'; resultType=btn.getAttribute('data-type'); renderResults();
  });
});
document.getElementById('favBtn').addEventListener('click',function(){
  if(!lastSearch) return;
  var r=[lastSearch.from,lastSearch.to];
  if(!favorites.some(function(x){return x[0]===r[0]&&x[1]===r[1];})){
    favorites.unshift(r); favorites=favorites.slice(0,6); bbSavePairs(BB_KEYS.favorites,favorites); renderFavorites();
  }
  this.textContent='★ পছন্দে রাখা হয়েছে';
  var btn=this; setTimeout(function(){btn.textContent='☆ পছন্দে রাখুন';},1800);
});
document.getElementById('copyBtn').addEventListener('click',function(){
  if(!lastSearch) return;
  var from=lastSearch.from,to=lastSearch.to;
  var lines=['বাসবন্ধু (BusBondhu): '+(lastSearch.fromInfo?lastSearch.fromInfo.label:bnStop(from))+' → '+(lastSearch.toInfo?lastSearch.toInfo.label:bnStop(to))];
  function copyLine(r){
    return '• '+(meta(r.bus).women?'♀ [শুধু নারীদের জন্য — পুরুষ যাত্রী উঠতে পারবেন না] ':'')
      +r.bus[0]+' — '+bnStop(r.bus[2][r.i])+' থেকে উঠুন, '+bnStop(r.bus[2][r.j])+' নামুন, ভাড়া '
      +fareLabel(r.est,r.bus)+' ('+fareSub(r.bus)+'), সময় '+fmtTime(r.est.lo,r.est.hi);
  }
  if(lastSearch.results.length){
    var sorted=lastSearch.results.slice().sort(function(a,b){return a.est.fare-b.est.fare;});
    sorted.filter(function(r){return !meta(r.bus).women;}).slice(0,3).forEach(function(r){ lines.push(copyLine(r)); });
    sorted.filter(function(r){return !!meta(r.bus).women;}).slice(0,2).forEach(function(r){ lines.push(copyLine(r)); });
  } else {
    lines.push('সরাসরি বাস নেই — বাস বদলে যেতে হবে।');
    var plans=transferPlans(lastSearch.fromInfo.stops,lastSearch.toInfo.stops,resultType);
    if(plans.length){
      lines.push('পরিকল্পনা ('+bnStop(plans[0].stop)+' স্টপেজে বাস বদল):');
      plans[0].legs.forEach(function(l,n){
        lines.push('  '+bnNum(n+1)+') '+(meta(l.bus).women?'♀ [শুধু নারীদের জন্য — পুরুষ যাত্রী উঠতে পারবেন না] ':'')
          +l.bus[0]+' — '+bnStop(l.from)+' থেকে উঠুন, '+bnStop(l.to)+' নামুন, ভাড়া '+fareLabel(l.est,l.bus));
      });
    }
  }
  lines.push('ভাড়া আনুমানিক — শুধু ধারণা, আসল ভাড়া বাসে উঠে নিশ্চিত করুন। ছাত্র হলেও সর্বনিম্ন ভাড়া ৳১০।');
  lines.push('— বাসবন্ধু (BusBondhu) · ঢাকায় নতুন? বাসবন্ধু পথ দেখাবে');
  var text=lines.join('\n');
  function done(){
    var m=document.getElementById('copyMsg'); m.style.display='inline';
    setTimeout(function(){m.style.display='none';},2000);
  }
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(done,function(){fallbackCopy(text);done();});
  } else { fallbackCopy(text); done(); }
});
function fallbackCopy(text){
  var ta=document.createElement('textarea');
  ta.value=text; ta.style.position='fixed'; ta.style.opacity='0';
  document.body.appendChild(ta); ta.select();
  try{ document.execCommand('copy'); }catch(e){}
  document.body.removeChild(ta);
}

/* ===== ভুল জানান (report error): mailto + কপি fallback, কোনো তথ্য সেভ হয় না =====
   Static site, তাই রিপোর্ট সরাসরি মালিকের ইমেইলে যায় (mailto, আগে থেকে সাজানো
   বাংলা লেখাসহ)। ইমেইল অ্যাপ না থাকলে একই লেখা কপি করে Messenger/WhatsApp-এ
   পেস্ট করা যাবে। */
var REPORT_EMAIL='me.contact.pranto@gmail.com';
var reportCtx=null,reportLastFocused=null;
function reportBtnHtml(ctx){
  return '<button type="button" class="report-btn" data-report="1"'
    +' data-rbus="'+esc(ctx.bus||'')+'" data-rfrom="'+esc(ctx.from||'')+'"'
    +' data-rto="'+esc(ctx.to||'')+'" data-rextra="'+esc(ctx.extra||'')+'"'
    +' aria-label="এই তথ্যে ভুল থাকলে জানান">⚑ ভুল জানান</button>';
}
function bindReportButtons(scope){
  if(!scope || !scope.querySelectorAll) return;
  Array.prototype.forEach.call(scope.querySelectorAll('[data-report]'),function(btn){
    if(btn.__reportBound) return; btn.__reportBound=true;
    btn.addEventListener('click',function(e){
      e.stopPropagation();
      openReport({bus:btn.getAttribute('data-rbus')||'',
        from:btn.getAttribute('data-rfrom')||'',
        to:btn.getAttribute('data-rto')||'',
        extra:btn.getAttribute('data-rextra')||''});
    });
  });
}
function buildReportText(ctx,type,details){
  ctx=ctx||{};
  var lines=['বাসবন্ধু (BusBondhu) — ভুল রিপোর্ট','ভুলের ধরন: '+(type||'অন্য ভুল')];
  if(ctx.bus) lines.push('বাস/রুট: '+ctx.bus);
  if(ctx.from||ctx.to) lines.push('কোথা থেকে → কোথায়: '+(ctx.from||'?')+' → '+(ctx.to||'?'));
  if(ctx.extra) lines.push(ctx.extra);
  lines.push('বিস্তারিত: '+((details||'').trim()||'(বিস্তারিত লেখা হয়নি)'));
  if(typeof location!=='undefined' && location.href) lines.push('পেজ: '+location.href);
  return lines.join('\n');
}
function reportMailtoHref(text){
  return 'mailto:'+REPORT_EMAIL
    +'?subject='+encodeURIComponent('বাসবন্ধু: ভুল রিপোর্ট')
    +'&body='+encodeURIComponent(text);
}
function copyReportText(text,done){
  if(typeof navigator!=='undefined' && navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(done,function(){ fallbackCopy(text); done(); });
  } else { fallbackCopy(text); done(); }
}
function currentReportText(){
  return buildReportText(reportCtx,
    document.getElementById('reportType').value,
    document.getElementById('reportDetails').value);
}
function refreshReportMail(){
  document.getElementById('reportMailBtn').setAttribute('href',reportMailtoHref(currentReportText()));
}
function openReport(ctx){
  reportCtx=ctx||{};
  reportLastFocused=document.activeElement;
  var parts=[];
  if(reportCtx.bus) parts.push('<b>'+esc(reportCtx.bus)+'</b>');
  if(reportCtx.from||reportCtx.to) parts.push(esc(reportCtx.from||'?')+' → '+esc(reportCtx.to||'?'));
  document.getElementById('reportContext').innerHTML=parts.length
    ? 'যে তথ্য নিয়ে জানাচ্ছেন: '+parts.join(' · ')
    : 'কোন বাস/রুটে ভুল, বিস্তারিততে লিখে দিন।';
  document.getElementById('reportMsg').textContent='';
  refreshReportMail();
  var ro=document.getElementById('reportOverlay');
  ro.hidden=false; ro.className='overlay report-overlay open';
  document.body.style.overflow='hidden';
  document.getElementById('reportDetails').focus();
}
function closeReport(){
  var ro=document.getElementById('reportOverlay');
  if(!ro || ro.hidden) return;
  ro.hidden=true; ro.className='overlay report-overlay';
  var detailOpen=document.getElementById('overlay').className.indexOf('open')>-1;
  if(!detailOpen) document.body.style.overflow='';
  if(reportLastFocused && reportLastFocused.focus) reportLastFocused.focus();
  reportLastFocused=null;
}
(function initReport(){
  var ro=document.getElementById('reportOverlay');
  if(!ro) return;
  document.getElementById('closeReport').addEventListener('click',closeReport);
  ro.addEventListener('click',function(e){ if(e.target===ro) closeReport(); });
  document.getElementById('reportType').addEventListener('change',refreshReportMail);
  document.getElementById('reportDetails').addEventListener('input',refreshReportMail);
  document.getElementById('reportCopyBtn').addEventListener('click',function(){
    copyReportText(currentReportText(),function(){
      document.getElementById('reportMsg').textContent='কপি হয়েছে ✓ — এখন Messenger/WhatsApp-এ পেস্ট করে পাঠান।';
    });
  });
  var footerBtn=document.getElementById('footerReportBtn');
  if(footerBtn) footerBtn.addEventListener('click',function(){
    var ctx={};
    if(typeof lastSearch!=='undefined' && lastSearch)
      ctx={from:lastSearch.fromInfo?lastSearch.fromInfo.label:bnStop(lastSearch.from),
           to:lastSearch.toInfo?lastSearch.toInfo.label:bnStop(lastSearch.to)};
    openReport(ctx);
  });
})();

/* সরাসরি বাস না থাকলে বাস বদলে যাওয়ার পরিকল্পনা */
var STOP_BUSES={};
BUSES.forEach(function(b,idx){
  b[2].forEach(function(st,i){
    (STOP_BUSES[st]=STOP_BUSES[st]||[]).push({idx:idx,i:i});
  });
});
var legCache={};
function bestLeg(from,to,type){
  type=type||'all';
  var key=type+'|'+from+'|'+to;
  if(legCache[key]!==undefined) return legCache[key];
  var best=null;
  (STOP_BUSES[from]||[]).forEach(function(x){
    var b=BUSES[x.idx];
    if(!busTypeOk(b,type)) return;
    var j=findStopIdx(b[2],to);
    if(j>-1 && j!==x.i){
      var intervals=Math.abs(j-x.i),est=estimate(intervals,b,segOf(b,x.i,j));
      var cand={bus:b,idx:x.idx,i:x.i,j:j,intervals:intervals,est:est,from:from,to:to};
      var pen=statusRank(b)*10000;
      if(!best || est.fare+pen<best.est.fare+statusRank(best.bus)*10000 || (est.fare+pen===best.est.fare+statusRank(best.bus)*10000 && est.lo<best.est.lo)) best=cand;
    }
  });
  legCache[key]=best;
  return best;
}
function planHtml(legs,title){
  var fare=0,lo=0,hi=0,hasWomen=false,hasUncertain=false;
  legs.forEach(function(l){
    fare+=l.est.fare;lo+=l.est.lo;hi+=l.est.hi;
    if(meta(l.bus).women) hasWomen=true;
    if(meta(l.bus).fareUncertain) hasUncertain=true;
  });
  var wait=legs.length-1;
  var html='<div class="plan'+(hasWomen?' has-women':'')+'"><h3>'+esc(title)+'</h3>';
  legs.forEach(function(l,n){
    html+='<div class="leg'+(meta(l.bus).women?' leg-women':'')+'">'
      +(meta(l.bus).women?womenBannerHtml('এই ধাপের বাসে পুরুষ যাত্রী উঠতে পারবেন না'):'')
      +bnNum(n+1)+') <b>'+esc(bnStop(l.from))+'</b> থেকে <b>'+esc(l.bus[0])+'</b>'+badgesHtml(l.bus)
      +' বাসে উঠুন, <b>'+esc(bnStop(l.to))+'</b> নেমে যান (ভাড়া '+fareLabel(l.est,l.bus)+', '+fareSub(l.bus)+')।</div>';
  });
  if(hasWomen)
    html+='<div class="warn women-warn"><b>সতর্কতা:</b> এই পরিকল্পনার একটি বাস <b>শুধু নারীদের পিংক বাস</b> — পুরুষ যাত্রীরা সেই বাসে উঠতে পারবেন না, আর প্রতি রুটে বাস মাত্র একটি বলে অনেকক্ষণ অপেক্ষা করতে হতে পারে।</div>';
  if(hasUncertain)
    html+='<div class="warn">এলিভেটেড এক্সপ্রেসওয়ের বাসের ভাড়া চার্ট অনুযায়ী — ওঠার আগে জিজ্ঞেস করে নিন।</div>';
  html+='<b>মোট ভাড়া (শুধু ধারণা): '+fareTotalLabel(legs)+'</b> — আসল ভাড়া বাসে উঠে নিশ্চিত করুন (প্রতিটি বাসে আলাদা ভাড়া, ছাত্র হলেও প্রতিবার সর্বনিম্ন ৳১০) · মোট সময় প্রায় '+fmtTime(lo+wait*5,hi+wait*15)
    +' (বাস বদলানোর অপেক্ষাসহ)'
    +reportBtnHtml({bus:legs.map(function(l){return l.bus[0];}).join(' + '),
      from:bnStop(legs[0].from),to:bnStop(legs[legs.length-1].to),
      extra:'বাস বদলের পরিকল্পনা: '+legs.map(function(l,n){return bnNum(n+1)+') '+l.bus[0]+' ('+bnStop(l.from)+' → '+bnStop(l.to)+')';}).join('; ')})
    +'</div>';
  return html;
}
/* একবার বদল: এলাকার সব স্টপেজ থেকে সেরা পরিকল্পনাগুলো (মানচিত্রেও একই হিসাব) */
var transferCache={};
function transferPlans(fromStops,toStops,type){
  type=type||'all';
  var key=type+'|'+fromStops.join(',')+'|'+toStops.join(',');
  if(transferCache[key]) return transferCache[key];
  /* একবার বদল: এলাকার সব স্টপেজ থেকে, সব সম্ভাব্য বদলির স্টপেজ ধরে */
  var plans=[],seenPlan={};
  fromStops.forEach(function(from){
    var transferStops={};
    (STOP_BUSES[from]||[]).forEach(function(x){
      if(!busTypeOk(BUSES[x.idx],type)) return;
      BUSES[x.idx][2].forEach(function(st){
        if(st!==from && toStops.indexOf(st)<0) transferStops[st]=1;
      });
    });
    Object.keys(transferStops).forEach(function(stop){
      var l1=bestLeg(from,stop,type);
      if(!l1) return;
      toStops.forEach(function(to){
        if(to===from) return;
        var l2=bestLeg(stop,to,type);
        if(l2 && l1.idx!==l2.idx){
          /* প্রায় একই পরিকল্পনা (একই দুই বাস) একবারই — সবচেয়ে সস্তাটা */
          var k=l1.idx+'-'+l2.idx;
          var cand={stop:stop,legs:[l1,l2],fare:l1.est.fare+l2.est.fare,lo:l1.est.lo+l2.est.lo};
          if(seenPlan[k]===undefined){ seenPlan[k]=plans.length; plans.push(cand); }
          else if(cand.fare<plans[seenPlan[k]].fare ||
                  (cand.fare===plans[seenPlan[k]].fare && cand.lo<plans[seenPlan[k]].lo)){
            plans[seenPlan[k]]=cand;
          }
        }
      });
    });
  });
  plans.sort(function(a,b){return (a.fare+a.legs.reduce(function(x,l){return x+statusRank(l.bus)*10000;},0))-(b.fare+b.legs.reduce(function(x,l){return x+statusRank(l.bus)*10000;},0)) || a.lo-b.lo;});
  transferCache[key]=plans;
  return plans;
}
function noDirectHtml(fromStops,toStops,type,heading){
  type=type||'all';
  var fromLabel=bnStop(fromStops[0]),toLabel=bnStop(toStops[0]);
  var html='<div class="empty"><b>'+esc(heading||(fromLabel+' থেকে '+toLabel+' সরাসরি কোনো বাস নেই।'))+'</b> বাস বদলে যেতে হবে — সহজ পরিকল্পনাগুলো নিচে দেওয়া হলো।'
    +(fromStops.length>1||toStops.length>1?' এলাকার সব স্টপেজ থেকে খোঁজা হয়েছে।':'')+'</div>';
  var plans=transferPlans(fromStops,toStops,type);
  var top=plans.slice(0,3);
  if(top.length){
    top.forEach(function(pl,n){
      html+=planHtml(pl.legs,'পরিকল্পনা '+bnNum(n+1)+' — একবার বাস বদল ('+bnStop(pl.stop)+' স্টপেজে)');
    });
  } else {
    /* দুইবার বদল: বড় মোড়গুলো দিয়ে, এলাকার সব স্টপেজ থেকে */
    var hubs=['Farmgate','Gulistan','Motijheel','Mirpur 10','Airport','Mohakhali','Shahbag','Jatrabari','Gabtoli','Kamalapur','Notun Bazar','Mohammadpur','Uttara (House Building)','Sayedabad'];
    var two=[],seenTwo={};
    fromStops.forEach(function(from){
      hubs.forEach(function(h1){
        if(h1===from||toStops.indexOf(h1)>-1) return;
        var l1=bestLeg(from,h1,type); if(!l1) return;
        hubs.forEach(function(h2){
          if(h2===from||toStops.indexOf(h2)>-1||h2===h1) return;
          var l2=bestLeg(h1,h2,type); if(!l2) return;
          toStops.forEach(function(to){
            var l3=bestLeg(h2,to,type);
            if(l3){
              var k=l1.idx+'-'+l2.idx+'-'+l3.idx;
              var cand={legs:[l1,l2,l3],fare:l1.est.fare+l2.est.fare+l3.est.fare,lo:l1.est.lo+l2.est.lo+l3.est.lo};
              if(seenTwo[k]===undefined){ seenTwo[k]=two.length; two.push(cand); }
              else if(cand.fare<two[seenTwo[k]].fare) two[seenTwo[k]]=cand;
            }
          });
        });
      });
    });
    two.sort(function(a,b){return (a.fare+a.legs.reduce(function(x,l){return x+statusRank(l.bus)*10000;},0))-(b.fare+b.legs.reduce(function(x,l){return x+statusRank(l.bus)*10000;},0)) || a.lo-b.lo;});
    if(two.length){
      html+=planHtml(two[0].legs,'পরিকল্পনা — দুইবার বাস বদল');
      if(two.length>1) html+=planHtml(two[1].legs,'আরেকটি পরিকল্পনা — দুইবার বাস বদল');
    } else {
      html+='<div class="empty">'
        +(type!=='all'
          ? 'বেছে নেওয়া ধরনের বাসে বদলেও সহজ পথ পাওয়া যায়নি। উপরে <b>সব বাস</b> বেছে নিলে বাকি বাস ও পরিকল্পনা দেখতে পারবেন।'
          : 'এই দুই জায়গার মধ্যে বাস বদলেও সহজ পথ পাওয়া যায়নি। কাছের বড় স্টপেজের নাম দিয়ে আবার খুঁজুন — যেমন ফার্মগেট, গুলিস্তান, মিরপুর ১০।')
        +'</div>';
    }
  }
  html+='<p class="note" style="margin-top:12px">নাম একটু আলাদা লিখলেও হতে পারে — যেমন “উত্তরা”র বদলে “হাউস বিল্ডিং”, কিংবা “ধানমন্ডি”র বদলে “ধানমন্ডি ২৭”।</p>';
  return html;
}

function bindCards(scope){
  bindReportButtons(scope);
  Array.prototype.forEach.call(scope.querySelectorAll('[data-bus]'),function(el){
    el.addEventListener('click',function(){
      openDetail(+el.getAttribute('data-bus'),
        el.hasAttribute('data-i')?+el.getAttribute('data-i'):null,
        el.hasAttribute('data-j')?+el.getAttribute('data-j'):null);
    });
  });
}

/* ===== এলাকা অনুযায়ী ===== */
var areaGrid=document.getElementById('areaGrid');
AREAS.forEach(function(a,ai){
  var stops=a[1].filter(function(s){return STOP_SET[s];});
  var b=document.createElement('button');
  b.type='button'; b.className='area-btn';
  b.innerHTML='<b>'+esc(a[0])+'</b><span>'+bnNum(stops.length)+'টি স্টপেজ</span>';
  b.addEventListener('click',function(){ showArea(ai); });
  areaGrid.appendChild(b);
});
function showArea(ai){
  var a=AREAS[ai],stops=a[1].filter(function(s){return STOP_SET[s];});
  var el=document.getElementById('areaBody');
  el.innerHTML='<div class="empty"><b>'+esc(a[0])+' এলাকার স্টপেজ</b> — যেকোনো একটিতে চাপ দিলে সেখান থেকে যাওয়া বাসগুলো দেখতে পারবেন।'
    +'<div class="chips">'+stops.map(function(s){
      return '<button type="button" class="chip" data-stopchip="'+esc(s)+'">'+esc(bnStop(s))+'</button>';
    }).join('')+'</div><div id="stopBuses"></div></div>';
  Array.prototype.forEach.call(el.querySelectorAll('[data-stopchip]'),function(btn){
    btn.addEventListener('click',function(){ showStopBuses(btn.getAttribute('data-stopchip')); });
  });
  el.scrollIntoView({behavior:'smooth',block:'nearest'});
}
function showStopBuses(stop){
  if(typeof mapFocusStop==='function') mapFocusStop(stop);
  var list=[];
  BUSES.forEach(function(b,idx){
    var i=findStopIdx(b[2],stop);
    if(i>-1) list.push({bus:b,idx:idx,i:i});
  });
  var el=document.getElementById('stopBuses');
  el.innerHTML='<p style="margin:16px 0 4px"><b>'+esc(bnStop(stop))+'</b> থেকে '+bnNum(list.length)+'টি বাস যায়:</p>'
    +(list.some(function(x){return !!meta(x.bus).women;})?'<p class="group-note">গোলাপি চিহ্নিত বাস <b>শুধু নারীদের জন্য</b> — পুরুষ যাত্রীরা উঠতে পারবেন না।</p>':'')
    +list.map(function(x){
      var s=x.bus[2];
      return '<button type="button" class="bus-row'+(meta(x.bus).women?' women-row':'')+'" data-bus="'+x.idx+'">'+busIcoHtml(x.bus)+'<span class="row-main">'
        +'<span class="nm">'+esc(x.bus[0])+'</span>'+badgesHtml(x.bus)
        +'<div class="rt">'+esc(bnStop(s[0]))+' ⇄ '+esc(bnStop(s[s.length-1]))+'</div></span>'
        +'<span class="go">রুট →</span></button>';
    }).join('')
    +'<div class="chips"><button type="button" class="chip" id="useAsFrom">এখান থেকে যাত্রা শুরু করুন</button>'
    +'<button type="button" class="chip" id="useAsTo">এখানে যেতে চাই</button></div>';
  var neigh={};
  list.forEach(function(x){
    var s=x.bus[2];
    if(x.i>0) neigh[s[x.i-1]]=(neigh[s[x.i-1]]||0)+1;
    if(x.i<s.length-1) neigh[s[x.i+1]]=(neigh[s[x.i+1]]||0)+1;
  });
  var neighList=Object.keys(neigh).sort(function(a,b){return neigh[b]-neigh[a];}).slice(0,8);
  if(neighList.length){
    el.innerHTML+='<p style="margin:16px 0 4px"><b>কাছাকাছি স্টপেজ</b> (এক স্টপেজ দূরে):</p><div class="chips">'
      +neighList.map(function(s){return '<button type="button" class="chip" data-neigh="'+esc(s)+'">'+esc(bnStop(s))+'</button>';}).join('')+'</div>';
    Array.prototype.forEach.call(el.querySelectorAll('[data-neigh]'),function(btn){
      btn.addEventListener('click',function(){ showStopBuses(btn.getAttribute('data-neigh')); });
    });
  }
  bindCards(el);
  document.getElementById('useAsFrom').addEventListener('click',function(){
    var f=document.getElementById('fromInput');
    f.value=bnStop(stop); f.setAttribute('data-stop',stop);
    window.scrollTo({top:0,behavior:'smooth'});
    document.getElementById('toInput').focus();
  });
  document.getElementById('useAsTo').addEventListener('click',function(){
    var t=document.getElementById('toInput');
    t.value=bnStop(stop); t.setAttribute('data-stop',stop);
    window.scrollTo({top:0,behavior:'smooth'});
    document.getElementById('fromInput').focus();
  });
}

/* ===== সব বাসের তালিকা ===== */
var listType='all',listShown=30;
function renderBusList(filter){
  var q=(filter||'').trim();
  var list=BUSES.map(function(b,idx){return {bus:b,idx:idx};}).sort(function(a,b){return statusRank(a.bus)-statusRank(b.bus);}).filter(function(x){
    if(!busTypeOk(x.bus,listType)) return false;
    if(!q) return true;
    if(matchScore(q,x.bus[0])>-1 && matchScore(q,x.bus[0])<=3) return true;
    if(matchScore(q,x.bus[1])>-1 && matchScore(q,x.bus[1])<=3) return true;
    return x.bus[2].some(function(s){ var sc=stopScore(q,s); return sc>-1 && sc<=2; });
  });
  var el=document.getElementById('busList');
  if(!list.length){
    document.getElementById('busCount').textContent='কোনো বাস পাওয়া যায়নি';
    el.innerHTML='<div class="empty">এই নামে বাস পাওয়া যায়নি। অন্য নাম লিখে দেখুন — বাংলা বা ইংরেজি দুইভাবেই চলবে।<br><button type="button" class="tool-btn" id="clearBusFilter" style="margin-top:12px">খোঁজ মুছে সব বাস দেখুন</button></div>';
    document.getElementById('clearBusFilter').addEventListener('click',function(){
      document.getElementById('busFilter').value=''; listShown=30; renderBusList('');
    });
    return;
  }
  var shown=Math.min(listShown,list.length);
  document.getElementById('busCount').textContent='তালিকায় '+bnNum(list.length)+'টি রুটের মধ্যে '+bnNum(shown)+'টি দেখানো হচ্ছে (পুরনো/অনিশ্চিত রুট আলাদা করে চিহ্নিত, সেগুলো নিচের দিকে)'
    +(listType==='women'?' — সবগুলোই ♀ শুধু নারীদের জন্য, পুরুষ যাত্রীরা উঠতে পারবেন না':'');
  el.innerHTML=list.slice(0,shown).map(function(x){
    var s=x.bus[2];
    return '<button type="button" class="bus-row'+(meta(x.bus).women?' women-row':'')+'" data-bus="'+x.idx+'">'+busIcoHtml(x.bus)+'<span class="row-main">'
      +'<span class="nm">'+esc(x.bus[0])+'</span>'+badgesHtml(x.bus)
      +'<div class="rt">'+esc(bnStop(s[0]))+' ⇄ '+esc(bnStop(s[s.length-1]))+' · '+bnNum(s.length)+'টি স্টপেজ</div></span>'
      +'<span class="go">রুট →</span></button>';
  }).join('')
  +(list.length>shown
    ? '<button type="button" class="tool-btn" id="moreBuses" style="margin-top:14px">আরও বাস দেখুন (বাকি '+bnNum(list.length-shown)+'টি)</button>'
    : '');
  bindCards(el);
  var more=document.getElementById('moreBuses');
  if(more) more.addEventListener('click',function(){
    listShown+=30;
    renderBusList(document.getElementById('busFilter').value);
  });
}
renderBusList('');
document.getElementById('busFilter').addEventListener('input',function(){ listShown=30; renderBusList(this.value); });
Array.prototype.forEach.call(document.querySelectorAll('#listSeg button'),function(btn){
  btn.addEventListener('click',function(){
    Array.prototype.forEach.call(document.querySelectorAll('#listSeg button'),function(x){x.className='';});
    btn.className='on'; listType=btn.getAttribute('data-type'); listShown=30;
    renderBusList(document.getElementById('busFilter').value);
  });
});

/* ===== বাসের বিস্তারিত ===== */
var overlay=document.getElementById('overlay'),detailState=null,lastFocused=null;
function openDetail(idx,i,j){
  detailState={idx:idx,i:i,j:j,reversed:false};
  if(i!==null && j!==null && j<i) detailState.reversed=true;
  lastFocused=document.activeElement;
  renderDetail();
  overlay.className='overlay open';
  document.body.style.overflow='hidden';
  if(typeof syncSticky==='function') syncSticky();
  var sheet=overlay.querySelector('.sheet');
  if(sheet) sheet.scrollTop=0;
  document.getElementById('closeSheet').focus();
}
function renderDetail(){
  var b=BUSES[detailState.idx];
  var stops=detailState.reversed?b[2].slice().reverse():b[2].slice();
  var n=stops.length;
  var hi=detailState.i===null?null:(detailState.reversed?n-1-detailState.i:detailState.i);
  var hj=detailState.j===null?null:(detailState.reversed?n-1-detailState.j:detailState.j);
  document.getElementById('sheetTitle').textContent=b[0];
  document.getElementById('sheetIco').className='bus-ico'+(meta(b).women?' women':'');
  document.getElementById('sheetSub').innerHTML=esc(bnStop(stops[0]))+' ⇄ '+esc(bnStop(stops[n-1]))+' · '+bnNum(n)+'টি স্টপেজ'+badgesHtml(b);
  var html='';
  if(meta(b).women) html+=womenBannerHtml('পিংক বাস — পুরুষ যাত্রী উঠতে পারবেন না · চালক ও কন্ডাক্টরও নারী · প্রতি রুটে বাস মাত্র একটি');
  if(hi!==null && hj!==null){
    var est=estimate(Math.abs(hj-hi),b,stops.slice(Math.min(hi,hj),Math.max(hi,hj)+1));
    html+='<div class="fare-box"><b>'+esc(bnStop(stops[hi]))+' → '+esc(bnStop(stops[hj]))+'</b><br>'
      +'ভাড়া: <b>'+fareLabel(est,b)+'</b> ('+fareSub(b)+(meta(b).ac && !meta(b).flat?', এসি ভাড়া অপারেটর ঠিক করে':'')+')'
      +(est.student?' · ছাত্র (ধারণা): <b>প্রায় '+taka(est.student)+'</b>':'')+' · সময়: <b>'+fmtTime(est.lo,est.hi)+'</b><br>'
      +'<span class="note">'+bnNum(Math.abs(hj-hi))+'টি স্টপেজ, প্রায় '+bnNum(est.km.toFixed(1))+' কিমি। যানজট অনুযায়ী সময় বাড়তে পারে।</span></div>';
  } else {
    var full=estimate(n-1,b,stops);
    html+='<div class="fare-box">পুরো রুটের ভাড়া: <b>'+fareLabel(full,b)+'</b> ('+fareSub(b)+')'
      +(full.student?' · ছাত্র (ধারণা): <b>প্রায় '+taka(full.student)+'</b>':'')+'<br>'
      +'<span class="note">'+(meta(b).flat||meta(b).fareText?'এই বাসে দূরত্ব অনুযায়ী ভাড়া কমে না।':(meta(b).women?'শুধু নারী যাত্রীদের বাস। সেপ্টেম্বর ২০২৬-এর ভাড়া বাড়ার পর পিংক বাসের ভাড়া কত, তা নিশ্চিত জানা যায়নি — ওঠার আগে জিজ্ঞেস করে নিন।':(meta(b).fareUncertain?'এলিভেটেড এক্সপ্রেসওয়ের বাস; ভাড়া অপারেটর/চার্ট অনুযায়ী — ওঠার আগে জিজ্ঞেস করে নিন।':(meta(b).ac?'এসি বাসে সরকারি হার নেই, ভাড়া অপারেটর ঠিক করে — এটা আনুমানিক।':(meta(b).inter?'আন্তঃজেলা রুট: প্রতি কিমি ৳২.৪০ হারে আনুমানিক ভাড়া, ছাত্র অর্ধেক ভাড়া প্রযোজ্য নয়। আসল ভাড়া বাসের চার্ট অনুযায়ী আলাদা হতে পারে।':'দূরত্ব অনুযায়ী ভাড়া কম-বেশি হবে, ছাত্র হলেও সর্বনিম্ন ৳১০। ভাড়া শুধু ধারণা — আসল ভাড়া বাসে উঠে নিশ্চিত করুন।')))))+'</span></div>';
  }
  html+='<button type="button" class="dir-btn" id="mapRouteBtn">মানচিত্রে এই রুট দেখুন</button> ';
  html+='<button type="button" class="dir-btn" id="copyDetailBtn">এই রুট কপি করুন</button> ';
  html+='<button type="button" class="dir-btn" id="dirBtn">দিক উল্টান: '+esc(bnStop(stops[n-1]))+' → '+esc(bnStop(stops[0]))+'</button> ';
  html+='<button type="button" class="dir-btn report-dir-btn" id="reportDetailBtn">⚑ ভুল জানান</button>';
  html+='<ol class="timeline'+(meta(b).women?' women-timeline':'')+'">'+stops.map(function(s,k){
    var cls=[],tag='';
    if(k===0||k===n-1) cls.push('end');
    if(k===hi){cls.push('hl');tag='<span class="tag">এখান থেকে উঠবেন</span>';}
    if(k===hj){cls.push('hl');cls.push('alight');tag='<span class="tag amber">এখানে নামবেন</span>';}
    return '<li class="'+cls.join(' ')+'"><span class="pt"></span>'+esc(bnStop(s))+tag+'</li>';
  }).join('')+'</ol>';
  if(meta(b).warn) html+='<div class="warn">'+esc(meta(b).warn)+'</div>';
  if(meta(b).note) html+='<div class="step">'+esc(meta(b).note)+'</div>';
  if(meta(b).hours) html+='<p class="note" style="margin-top:10px">সময়সূচি: <b>'+esc(meta(b).hours)+'</b></p>';
  html+='<p class="note" style="margin-top:10px">রুটের অবস্থা: <b>'
    +(meta(b).status==='superseded'?'পুরনো রুট — ফ্র্যাঞ্চাইজিতে বদলে গেছে ('+esc(meta(b).supersededBy)+')':(meta(b).status==='current'?'এখন চলছে বলে জানা':'অনিশ্চিত — সূত্রে মতভেদ বা যাচাই হয়নি'))
    +'</b> · সূত্র: '+esc(meta(b).src)+' · শেষ মিলিয়ে দেখা: '+esc(meta(b).checked)
    +'। ভাড়া আনুমানিক — শুধু ধারণা, আসল ভাড়া বাসে উঠে নিশ্চিত করুন।</p>';
  html+='<p class="note" style="margin-top:16px">বাস দুই দিকেই চলে। ওঠার আগে হেলপারকে জিজ্ঞেস করে নিন বাসটি আপনার দিকে যাচ্ছে কিনা। রুট সংস্কারের কারণে স্টপেজ বদলে যেতে পারে।</p>';
  document.getElementById('sheetBody').innerHTML=html;
  document.getElementById('mapRouteBtn').addEventListener('click',function(){
    var bb=BUSES[detailState.idx];
    closeDetail();
    setMapOpen(true,false);
    if(detailState.i!==null && detailState.j!==null)
      drawRouteOnMap(bb,detailState.i,detailState.j,estimate(Math.abs(detailState.j-detailState.i),bb,segOf(bb,detailState.i,detailState.j)));
    else drawRouteOnMap(bb,0,bb[2].length-1,null);
    document.getElementById('mapSec').scrollIntoView({behavior:'smooth',block:'start'});
    setTimeout(function(){ if(mapObj) mapObj.invalidateSize(); },350);
  });
  document.getElementById('copyDetailBtn').addEventListener('click',function(){
    var bb=BUSES[detailState.idx];
    var text=(meta(bb).women?'♀ [শুধু নারীদের জন্য — পুরুষ যাত্রী উঠতে পারবেন না] ':'')
      +bb[0]+'\n'+bb[2].map(function(st){return bnStop(st);}).join(' → ')
      +'\nভাড়া আনুমানিক — শুধু ধারণা, আসল ভাড়া বাসে উঠে নিশ্চিত করুন। ছাত্র হলেও সর্বনিম্ন ভাড়া ৳১০।';
    var btn=this;
    function done(){ btn.textContent='কপি হয়েছে ✓'; setTimeout(function(){btn.textContent='এই রুট কপি করুন';},2000); }
    if(navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(text).then(done,function(){fallbackCopy(text);done();});
    else { fallbackCopy(text); done(); }
  });
  document.getElementById('reportDetailBtn').addEventListener('click',function(){
    var bb=BUSES[detailState.idx];
    var st=detailState.reversed?bb[2].slice().reverse():bb[2];
    var nn=st.length;
    var a=detailState.i===null?st[0]:st[detailState.reversed?nn-1-detailState.i:detailState.i];
    var c=detailState.j===null?st[nn-1]:st[detailState.reversed?nn-1-detailState.j:detailState.j];
    openReport({bus:bb[0],from:bnStop(a),to:bnStop(c),
      extra:'পুরো রুট: '+bnStop(st[0])+' ⇄ '+bnStop(st[nn-1])+' ('+bnNum(nn)+'টি স্টপেজ)'});
  });
  document.getElementById('dirBtn').addEventListener('click',function(){
    detailState.reversed=!detailState.reversed; renderDetail();
    var sheet=overlay.querySelector('.sheet');
    if(sheet) sheet.scrollTop=0;
    document.getElementById('dirBtn').focus();
  });
}
function closeDetail(){
  if(overlay.className.indexOf('open')<0) return;
  overlay.className='overlay'; document.body.style.overflow='';
  if(typeof syncSticky==='function') syncSticky();
  if(lastFocused && lastFocused.focus) lastFocused.focus();
  lastFocused=null;
}
document.getElementById('closeSheet').addEventListener('click',closeDetail);
overlay.addEventListener('click',function(e){ if(e.target===overlay) closeDetail(); });
document.addEventListener('keydown',function(e){
  if(e.key!=='Escape') return;
  var ro=document.getElementById('reportOverlay');
  if(ro && !ro.hidden) closeReport(); else closeDetail();
});

/* জনপ্রিয় রুটের চিপ */
Array.prototype.forEach.call(document.querySelectorAll('.route-chip'),function(btn){
  btn.addEventListener('click',function(){
    var f=document.getElementById('fromInput'),t=document.getElementById('toInput');
    f.value=bnStop(btn.getAttribute('data-from')); f.setAttribute('data-stop',btn.getAttribute('data-from'));
    t.value=bnStop(btn.getAttribute('data-to')); t.setAttribute('data-stop',btn.getAttribute('data-to'));
    doSearch();
  });
});

/* টার্মিনাল/জায়গার বোতাম: গন্তব্য হিসেবে বসানো */
Array.prototype.forEach.call(document.querySelectorAll('.place-btn'),function(btn){
  btn.addEventListener('click',function(){
    var stop=btn.getAttribute('data-stop'),t=document.getElementById('toInput'),f=document.getElementById('fromInput');
    t.value=bnStop(stop); t.setAttribute('data-stop',stop);
    window.scrollTo({top:0,behavior:'smooth'});
    if(f.value.trim() && norm(f.value)!==norm(t.value)) doSearch(); else f.focus();
  });
});

/* ===== ভাড়া হিসাব ===== */
var kmRange=document.getElementById('kmRange');
function updateFare(){
  var km=parseFloat(kmRange.value);
  var t=FARE_TYPES[document.getElementById('fareType').value]||FARE_TYPES.city;
  var fare=Math.max(t.min,Math.round(km*t.rate));
  document.getElementById('kmVal').textContent=bnNum(km)+' কিমি';
  document.getElementById('fareNormal').textContent='প্রায় '+taka(fare);
  document.getElementById('fareStudent').textContent=t.student?'প্রায় '+taka(Math.max(10,Math.round(fare/2))):'প্রযোজ্য নয়';
}
kmRange.addEventListener('input',updateFare);
document.getElementById('fareType').addEventListener('change',updateFare);
updateFare();

/* ===== স্বয়ংক্রিয় সামঞ্জস্য পরীক্ষা (consistency checks) ===== */
(function(){
  var issues=[];
  var seenRoute={};
  BUSES.forEach(function(b,idx){
    var key=b[1]+'|'+b[2].join('>');
    if(seenRoute[key]!==undefined) issues.push('duplicate route: '+b[1]);
    seenRoute[key]=idx;
    var seenStop={};
    b[2].forEach(function(st){
      if(seenStop[st]) issues.push('repeated stop '+st+' in '+b[1]);
      seenStop[st]=1;
      if(!STOP_BN[st]) issues.push('missing Bangla name: '+st);
    });
    for(var k=0;k<b[2].length-1;k++){
      var d=stopDistKm(b[2][k],b[2][k+1]);
      if(d!==null && d>3 && !GAP_KM[b[2][k]+'|'+b[2][k+1]] && !GAP_KM[b[2][k+1]+'|'+b[2][k]]
         && !(b[3]&&b[3].partial) && !(b[3]&&b[3].expressway))
        issues.push('adjacency outlier '+b[1]+': '+b[2][k]+' -> '+b[2][k+1]+' '+d.toFixed(1)+'km');
    }
    if(!b[3] || !b[3].status) issues.push('missing status: '+b[1]);
  });
  PLACES.forEach(function(pl){ if(!STOP_SET[pl[2]]) issues.push('PLACES target missing: '+pl[0]+' -> '+pl[2]); });
  AREAS.forEach(function(a){ a[1].forEach(function(st){ if(!STOP_SET[st]) issues.push('AREAS stop missing: '+a[0]+' -> '+st); }); });
  var metro=MAP_POINTS.filter(function(pt){return pt[1]==='metro';});
  if(metro.length!==16) issues.push('metro pins '+metro.length+'/16');
  metro.forEach(function(pt){ if(!STOP_COORDS[pt[0]]) issues.push('metro pin no coords: '+pt[0]); });
  window.__guideChecks={issues:issues,routes:BUSES.length,stops:ALL_STOPS.length,metroPins:metro.length};
  if(issues.length && window.console) console.warn('BusBondhu data checks:',issues);
})();

/* ===== থিম: একটা আইকন থেকে বাছুন (পছন্দ এই ডিভাইসে সেভ থাকে) ===== */
var THEME_META={green:'#065c31',dark:'#03130c',cream:'#fff6e6'};
var THEME_NAMES={green:'সবুজ',dark:'ডার্ক',cream:'ঢাকার বাস'};
var themeFab=document.getElementById('themeFab'),themeMenu=document.getElementById('themeMenu');
function closeThemeMenu(){
  themeMenu.className='theme-menu';
  themeFab.setAttribute('aria-expanded','false');
}
function setTheme(name,save){
  if(!THEME_META[name]) name='cream';
  if(save!==false) bbStoreSet(BB_KEYS.theme,name);
  document.documentElement.setAttribute('data-theme',name);
  var meta=document.getElementById('themeColor');
  if(meta) meta.setAttribute('content',THEME_META[name]);
  Array.prototype.forEach.call(document.querySelectorAll('[data-theme-choice]'),function(btn){
    btn.setAttribute('aria-checked',btn.getAttribute('data-theme-choice')===name?'true':'false');
  });
  document.getElementById('themeDot').className='cur-dot '+name;
  themeFab.setAttribute('aria-label','থিম বাছুন — এখন '+THEME_NAMES[name]+' থিম চলছে');
  if(typeof mapRestyle==='function') mapRestyle(name);
}
themeFab.addEventListener('click',function(e){
  e.stopPropagation();
  var open=themeMenu.className.indexOf('open')>-1;
  if(open) closeThemeMenu();
  else { themeMenu.className='theme-menu open'; themeFab.setAttribute('aria-expanded','true'); }
});
themeMenu.addEventListener('click',function(e){ e.stopPropagation(); });
document.addEventListener('click',function(){ closeThemeMenu(); });
document.addEventListener('keydown',function(e){
  if(e.key==='Escape' && themeMenu.className.indexOf('open')>-1){ closeThemeMenu(); themeFab.focus(); }
});
Array.prototype.forEach.call(document.querySelectorAll('[data-theme-choice]'),function(btn){
  btn.addEventListener('click',function(){
    setTheme(btn.getAttribute('data-theme-choice'));
    closeThemeMenu(); themeFab.focus();
  });
});
/* সেভ করা থিম থাকলে সেটাই, না হলে মূল ঢাকার বাস (cream) থিম */
setTheme(bbStoreGet(BB_KEYS.theme)||'cream',false);

/* ===== UX: clear বোতাম, sticky সারাংশ, উপরে যান, bottom nav active ===== */
function syncClearBtns(){
  [['fromInput','clearFrom'],['toInput','clearTo']].forEach(function(pair){
    var inp=document.getElementById(pair[0]),btn=document.getElementById(pair[1]);
    if(inp&&btn) btn.className='clear-btn'+(inp.value.trim()?' show':'');
  });
}
[['fromInput','clearFrom'],['toInput','clearTo']].forEach(function(pair){
  var inp=document.getElementById(pair[0]),btn=document.getElementById(pair[1]);
  inp.addEventListener('input',syncClearBtns);
  inp.addEventListener('focus',syncClearBtns);
  btn.addEventListener('click',function(){
    inp.value=''; inp.removeAttribute('data-stop'); syncClearBtns(); inp.focus();
  });
});
syncClearBtns();
function goToSearch(){
  document.getElementById('searchCard').scrollIntoView({behavior:'smooth',block:'start'});
  setTimeout(function(){ document.getElementById('fromInput').focus(); },450);
}
document.getElementById('newSearchBtn').addEventListener('click',goToSearch);
document.getElementById('ssChange').addEventListener('click',goToSearch);
var stickySummary=document.getElementById('stickySummary'),backTopBtn=document.getElementById('backTop');
function syncSticky(){
  var card=document.getElementById('searchCard');
  var past=card && card.getBoundingClientRect().bottom<0;
  var sheetOpen=document.getElementById('overlay').className.indexOf('open')>-1;
  var show=!!(lastSearch && past && !sheetOpen);
  stickySummary.className='sticky-summary'+(show?' show':'');
  stickySummary.setAttribute('aria-hidden',show?'false':'true');
  backTopBtn.className='back-top'+(window.scrollY>700 && !sheetOpen?' show':'');
}
var scrollTick=false;
window.addEventListener('scroll',function(){
  if(scrollTick) return; scrollTick=true;
  requestAnimationFrame(function(){ scrollTick=false; syncSticky(); });
},{passive:true});
backTopBtn.addEventListener('click',function(){
  window.scrollTo({top:0,behavior:mapReduceMotion()?'auto':'smooth'});
});
syncSticky();

/* ===== রুট পেজ থেকে ডিপ লিংক: /?from=Mirpur%2010&to=Gulistan#searchCard
   স্ট্যাটিক রুট পেজের (route/…) "অ্যাপে এই রুট খুঁজুন" লিংক এখানে আসে।
   দুই স্টপেজই চেনা গেলে সরাসরি খোঁজা হয়; না চিনলে লেখাটা বসিয়ে রাখা হয়। */
(function(){
  try{
    var q=new URLSearchParams(window.location.search);
    var from=q.get('from'),to=q.get('to');
    if(!from && !to) return;
    function setStop(input,val){
      if(!val) return false;
      if(STOP_SET[val]){ input.value=bnStop(val); input.setAttribute('data-stop',val); return true; }
      var r=resolveStop(val);
      if(r){ input.value=bnStop(r); input.setAttribute('data-stop',r); return true; }
      input.value=val; input.removeAttribute('data-stop'); return false;
    }
    var fIn=document.getElementById('fromInput'),tIn=document.getElementById('toInput');
    var okF=setStop(fIn,from),okT=setStop(tIn,to);
    if(typeof syncClearBtns==='function') syncClearBtns();
    if(okF && okT && fIn.getAttribute('data-stop')!==tIn.getAttribute('data-stop')) doSearch();
  }catch(e){ /* ডিপ লিংক না চললেও অ্যাপ স্বাভাবিকভাবে খুলবে */ }
})();
if('IntersectionObserver' in window){
  var navLinks=Array.prototype.slice.call(document.querySelectorAll('.bottom-nav a'));
  var navObs=new IntersectionObserver(function(entries){
    entries.forEach(function(en){
      if(en.isIntersecting){
        navLinks.forEach(function(a){
          a.className=a.getAttribute('href')==='#'+en.target.id?'on':'';
        });
      }
    });
  },{rootMargin:'-35% 0px -55% 0px'});
  ['searchCard','mapSec','allBuses','areas','fareSec'].forEach(function(id){
    var el=document.getElementById(id); if(el) navObs.observe(el);
  });
}


/* ===== PWA: অফলাইন (service worker), ইনস্টল ব্যানার, অফলাইন নির্দেশক ===== */
(function(){
  if('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)){
    window.addEventListener('load',function(){
      navigator.serviceWorker.register('sw.js').catch(function(){ /* অফলাইন সুবিধা না হলেও সাইট চলবে */ });
    });
  }

  /* অফলাইন / অনলাইন নির্দেশক */
  var pill=document.getElementById('offlinePill'),onlineTimer=null;
  function showOffline(){
    if(!pill) return;
    if(onlineTimer){ clearTimeout(onlineTimer); onlineTimer=null; }
    pill.textContent='অফলাইন আছেন — সেভ করা তথ্য থেকে চলছে';
    pill.className='offline-pill offline';
    pill.hidden=false;
  }
  function showOnline(){
    if(!pill) return;
    pill.textContent='আবার অনলাইন হয়েছেন';
    pill.className='offline-pill online';
    pill.hidden=false;
    if(onlineTimer) clearTimeout(onlineTimer);
    onlineTimer=setTimeout(function(){ pill.hidden=true; },3000);
  }
  window.addEventListener('offline',showOffline);
  window.addEventListener('online',showOnline);
  if(navigator.onLine===false) showOffline();

  /* ইনস্টল ব্যানার: ব্রাউজার সুযোগ দিলেই দেখাবে, বন্ধ করলে ১৪ দিন আর দেখাবে না */
  var banner=document.getElementById('pwaInstall'),
      installBtn=document.getElementById('pwaInstallBtn'),
      closeBtn=document.getElementById('pwaInstallClose'),
      deferredPrompt=null;
  function isStandalone(){
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
           window.navigator.standalone===true;
  }
  function recentlyDismissed(){
    var at=parseInt(bbStoreGet(BB_KEYS.installDismissed)||'0',10);
    return at>0 && (Date.now()-at) < 14*24*60*60*1000;
  }
  window.addEventListener('beforeinstallprompt',function(e){
    e.preventDefault();
    deferredPrompt=e;
    if(banner && !isStandalone() && !recentlyDismissed()) banner.hidden=false;
  });
  if(installBtn) installBtn.addEventListener('click',function(){
    if(!deferredPrompt){ if(banner) banner.hidden=true; return; }
    var promptEvent=deferredPrompt;
    deferredPrompt=null;
    if(banner) banner.hidden=true;
    promptEvent.prompt();
    if(promptEvent.userChoice) promptEvent.userChoice.then(function(choice){
      if(choice && choice.outcome!=='accepted')
        bbStoreSet(BB_KEYS.installDismissed,String(Date.now()));
    }).catch(function(){});
  });
  if(closeBtn) closeBtn.addEventListener('click',function(){
    if(banner) banner.hidden=true;
    bbStoreSet(BB_KEYS.installDismissed,String(Date.now()));
  });
  window.addEventListener('appinstalled',function(){
    deferredPrompt=null;
    if(banner) banner.hidden=true;
  });
})();
