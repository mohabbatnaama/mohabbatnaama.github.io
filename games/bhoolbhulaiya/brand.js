(function(){
  var cfg = window.MN || {};
  var game = cfg.game || 'गेम';
  var version = cfg.version || '1.0';
  var email = cfg.email || 'mohabbatnaamastudio@proton.me';

  function make(tag, cls, html){
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  function init(){
    var head = make('div','mn-head','<span class="mn-title">मोहब्बत नामा</span>');
    if (cfg.home) {
      var back = make('a','mn-home','&#8592; गेम');
      back.href = cfg.home;
      back.setAttribute('aria-label','सारे गेम');
      head.appendChild(back);
    }
    var btn = make('button','mn-report','रिपोर्ट');
    btn.type = 'button';
    btn.setAttribute('aria-label','शिकायत भेजें');
    head.appendChild(btn);
    document.body.appendChild(head);
    document.body.appendChild(make('div','mn-mark','मोहब्बत नामा'));

    var ov = null;
    function deviceLine(){
      var ua = navigator.userAgent || '';
      var m = ua.match(/Android\s+[\d.]+;\s*([^;)]+)/);
      var model = m ? m[1].trim() : '';
      if (!model || /^(wv|Mobile|K)$/i.test(model)) model = 'Android फ़ोन';
      return model + ' · Android';
    }
    function open(){
      if (ov) return;
      ov = make('div','mn-ov');
      var card = make('div','mn-card');
      card.appendChild(make('h3',null,'शिकायत या सुझाव'));
      card.appendChild(make('p',null,'गेम: <b>'+game+' '+version+'</b><br>फ़ोन: '+deviceLine()));
      var ta = make('textarea');
      ta.setAttribute('placeholder','क्या दिक्कत आई? (जैसे: पासा अटक जाता है)');
      card.appendChild(ta);
      var row = make('div','mn-row');
      var send = make('button','mn-btn mn-send','ईमेल में भेजें');
      send.type='button';
      var copy = make('button','mn-btn mn-copy','ईमेल कॉपी करें');
      copy.type='button';
      var close = make('button','mn-btn mn-close','बंद');
      close.type='button';
      row.appendChild(send); row.appendChild(copy); row.appendChild(close);
      card.appendChild(row);
      var ok = make('div','mn-ok','');
      card.appendChild(ok);
      ov.appendChild(card);
      document.body.appendChild(ov);

      function body(){
        return 'गेम: ' + game + ' ' + version + '\nफ़ोन: ' + deviceLine() + '\n\nसमस्या: ' + (ta.value || '(खाली)') + '\n';
      }
      send.onclick = function(){
        var href = 'mailto:' + email + '?subject=' + encodeURIComponent('रिपोर्ट: ' + game + ' ' + version) + '&body=' + encodeURIComponent(body());
        window.location.href = href;
        ok.textContent = 'ईमेल ऐप खुल रहा है…';
      };
      copy.onclick = function(){
        var t = 'To: ' + email + '\nSubject: रिपोर्ट: ' + game + ' ' + version + '\n\n' + body();
        var done = function(){ ok.textContent = 'कॉपी हो गया — ईमेल में चिपका दें'; };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(t).then(done, fallback);
        } else { fallback(); }
        function fallback(){
          var tmp = make('textarea');
          tmp.value = t;
          tmp.style.position='fixed'; tmp.style.left='-9999px';
          document.body.appendChild(tmp); tmp.select();
          try { document.execCommand('copy'); done(); } catch(e){ ok.textContent = 'कॉपी नहीं हो सका'; }
          document.body.removeChild(tmp);
        }
      };
      close.onclick = function(){ document.body.removeChild(ov); ov = null; };
    }
    btn.onclick = open;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
