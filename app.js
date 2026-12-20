var WC = (function () {

  var ACCOUNTS = [
    { id: 'student1', pwd: '111', name: 'Li Muze', role: 'Student' },
    { id: 'student2', pwd: '111', name: 'Liu Zihan', role: 'Student' },
    { id: 'student3', pwd: '111', name: 'Li Muze', role: 'Student' },
    { id: 'student4', pwd: '111', name: 'Liu Ronghan', role: 'Student' },
    { id: 'student5', pwd: '111', name: 'Feng Zino', role: 'Student' },
    { id: 'student6', pwd: '111', name: 'Wang Wei', role: 'Student' },
    { id: 'student7', pwd: '111', name: 'Zhong Zixuan', role: 'Student' },
    { id: 'student8', pwd: '111', name: 'Miao Jialin', role: 'Student' },
    { id: 'student9', pwd: '111', name: 'Ding Sinian', role: 'Student' },
    { id: 'student10', pwd: '111', name: 'Sun Yichen', role: 'Student' },
    { id: 'teacher', pwd: '222', name: 'Ms Zhang', role: 'Teacher' },
    { id: 'admin1', pwd: 'X X XXX,O O OOO', name: 'Wang Taorun', role: 'Admin' }
  ];

  var K_USER = 'wc_user', K_POSTS = 'wc_posts', K_AV = 'wc_avatars';

  function read(k, d) {
    try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; }
  }
  function write(k, v) { localStorage.setItem(k, JSON.stringify(v)); }

  function me() { return read(K_USER, null); }
  function posts() { return read(K_POSTS, []); }
  function avatars() { return read(K_AV, {}); }

  function hasChinese(s) {
    return /[\u4e00-\u9fa5\u3000-\u303f\uff00-\uffef]/.test(s);
  }

  function avatarHTML(userId, name, cls) {
    var av = avatars()[userId];
    var inner = '';
    if (av && av.t === 'photo') inner = '<img src="' + av.d + '" alt="">';
    else if (av && av.t === 'emoji') inner = av.d;
    else inner = (name || '?').charAt(0).toUpperCase();
    return '<div class="avatar ' + (cls || '') + '">' + inner + '</div>';
  }

  function timeAgo(ts) {
    var s = Math.floor((Date.now() - ts) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + ' minutes ago';
    if (s < 86400) return Math.floor(s / 3600) + ' hours ago';
    return Math.floor(s / 86400) + ' days ago';
  }

  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._tm);
    t._tm = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  function login(u, p) {
    var key = String(u || '').trim().toLowerCase();
    for (var i = 0; i < ACCOUNTS.length; i++) {
      var acc = ACCOUNTS[i];
      if (acc.name.toLowerCase() === key && acc.pwd === p) {
        write(K_USER, { id: acc.id, name: acc.name, role: acc.role });
        return acc;
      }
    }
    return null;
  }


  function logout() {
    localStorage.removeItem(K_USER);
    location.href = 'login.html';
  }

  function clearAll() {
    localStorage.removeItem(K_USER);
    localStorage.removeItem(K_POSTS);
    localStorage.removeItem(K_AV);
    location.href = 'login.html';
  }

  function compress(file, maxSize, cb) {
    var reader = new FileReader();
    reader.onload = function (e) {
      var img = new Image();
      img.onload = function () {
        var w = img.width, h = img.height;
        var scale = Math.min(1, maxSize / Math.max(w, h));
        var cv = document.createElement('canvas');
        cv.width = Math.round(w * scale);
        cv.height = Math.round(h * scale);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        cb(cv.toDataURL('image/jpeg', 0.78));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  var pendingImgs = [];
  var commentOpen = {};

  function setCompAvatar() {
    var u = me();
    var ca = document.getElementById('compAvatar');
    if (!ca || !u) return;
    var av = avatars()[u.id];
    ca.className = 'avatar sm';
    if (av && av.t === 'photo') ca.innerHTML = '<img src="' + av.d + '">';
    else if (av && av.t === 'emoji') ca.innerHTML = av.d;
    else ca.innerHTML = (u.name || '?').charAt(0).toUpperCase();
  }

  function initPage() {
    var u = me();
    if (!u) { location.replace('login.html'); return; }

    var guard = document.getElementById('guard');
    if (guard) guard.style.display = 'none';

    document.getElementById('meName').textContent = u.name;
    document.getElementById('welcome').textContent = 'Welcome back, ' + u.name + '!';
    setCompAvatar();

    document.getElementById('logoutBtn').onclick = logout;
    document.getElementById('meBtn').onclick = openAvatarModal;

    var ta = document.getElementById('postText');
    var count = document.getElementById('count');
    var postBtn = document.getElementById('postBtn');

    ta.addEventListener('input', function () {
      count.textContent = ta.value.length + ' / 2000';
      if (hasChinese(ta.value)) {
        ta.classList.add('bad');
        toast('Please write in English only.');
      } else {
        ta.classList.remove('bad');
      }
    });

    document.getElementById('photoInput').addEventListener('change', function (e) {
      var files = Array.prototype.slice.call(e.target.files);
      if (pendingImgs.length + files.length > 9) { toast('You can add up to 9 photos.'); return; }
      files.forEach(function (f) {
        compress(f, 1100, function (data) {
          pendingImgs.push(data);
          renderPreviews();
        });
      });
      e.target.value = '';
    });

    postBtn.onclick = function () {
      var text = ta.value.trim();
      if (hasChinese(text)) { toast('Please write in English only.'); return; }
      if (text.split(/\s+/).filter(Boolean).length < 3) { toast('Write a full sentence, please 🙂'); return; }

      var list = posts();
      list.unshift({
        id: 'p' + Date.now(),
        uid: u.id,
        uname: u.name,
        text: text,
        imgs: pendingImgs.slice(),
        time: Date.now(),
        likes: [],
        comments: []
      });
      write(K_POSTS, list);

      ta.value = ''; count.textContent = '0 / 2000';
      pendingImgs = []; renderPreviews();
      renderFeed();
      toast('Posted!');
    };

    document.getElementById('closeModal').onclick = closeAvatarModal;
    document.getElementById('avatarModal').onclick = function (e) {
      if (e.target.id === 'avatarModal') closeAvatarModal();
    };
    document.getElementById('clearAvatars').onclick = function () {
      if (confirm('Clear all local data on this device?')) clearAll();
    };
    document.getElementById('avatarFile').addEventListener('change', function (e) {
      var f = e.target.files[0];
      if (!f) return;
      compress(f, 420, function (data) {
        var map = avatars();
        map[u.id] = { t: 'photo', d: data };
        write(K_AV, map);
        setCompAvatar();
        renderFeed();
        closeAvatarModal();
        toast('Avatar updated!');
      });
      e.target.value = '';
    });

    var emojis = ['🐱','🦊','🐼','🦉','🐧','🐸','🌟','🍀','🎨','⚽','🎧','📷'];
    var row = document.getElementById('emojiRow');
    row.innerHTML = '';
    emojis.forEach(function (em) {
      var b = document.createElement('button');
      b.textContent = em;
      b.onclick = function () {
        var map = avatars();
        map[u.id] = { t: 'emoji', d: em };
        write(K_AV, map);
        setCompAvatar();
        renderFeed();
        closeAvatarModal();
        toast('Avatar updated!');
      };
      row.appendChild(b);
    });

    document.getElementById('lightbox').onclick = function () {
      this.classList.remove('show');
    };

    bindFeedEvents();
    renderFeed();
  }

  function bindFeedEvents() {
    var feed = document.getElementById('feed');
    if (!feed || feed._bound) return;
    feed._bound = true;

    feed.addEventListener('click', function (e) {
      var del = e.target.closest('.p-del');
      if (del) {
        var card = del.closest('.post');
        var pid = card && card.dataset.pid;
        if (!pid) return;
        var cur = me();
        var target = posts().filter(function (x) { return x.id === pid; })[0];
        if (!target) return;
        if (target.uid !== cur.id && cur.role !== 'Admin') {
          toast('You can only delete your own posts.');
          return;
        }
        if (!confirm('Delete this post?')) return;
        write(K_POSTS, posts().filter(function (x) { return x.id !== pid; }));
        renderFeed();
        toast('Post deleted.');
        return;
      }

      var like = e.target.closest('.like');
      if (like) {
        var lcard = like.closest('.post');
        var lid = lcard && lcard.dataset.pid;
        if (!lid) return;
        var all = posts();
        var t = all.filter(function (x) { return x.id === lid; })[0];
        if (!t) return;
        var u = me();
        var idx = t.likes.indexOf(u.id);
        if (idx > -1) t.likes.splice(idx, 1); else t.likes.push(u.id);
        write(K_POSTS, all);
        renderFeed();
        return;
      }

      var tog = e.target.closest('.cmt-toggle');
      if (tog) {
        var tcard = tog.closest('.post');
        var tid = tcard && tcard.dataset.pid;
        if (!tid) return;
        commentOpen[tid] = !commentOpen[tid];
        renderFeed();
        return;
      }

      var cdel = e.target.closest('.cmt-del');
      if (cdel) {
        var ccard = cdel.closest('.post');
        var cpid = ccard && ccard.dataset.pid;
        var ci = +cdel.dataset.ci;
        if (!cpid || isNaN(ci)) return;
        var arr = posts();
        var pt = arr.filter(function (x) { return x.id === cpid; })[0];
        if (!pt || !pt.comments) return;
        pt.comments.splice(ci, 1);
        write(K_POSTS, arr);
        renderFeed();
        return;
      }

      var sendBtn = e.target.closest('.cmt-send');
      if (sendBtn) {
        var scard = sendBtn.closest('.post');
        var sid = scard && scard.dataset.pid;
        var inp = scard && scard.querySelector('.cmt-input input');
        if (!sid || !inp) return;
        submitComment(sid, inp);
        return;
      }
    });

    feed.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var inp = e.target.closest('.cmt-input input');
      if (!inp) return;
      var card = inp.closest('.post');
      var pid = card && card.dataset.pid;
      if (!pid) return;
      e.preventDefault();
      submitComment(pid, inp);
    });
  }

  function submitComment(pid, inp) {
    var txt = inp.value.trim();
    if (!txt) return;
    if (hasChinese(txt)) {
      inp.classList.add('bad');
      toast('Please write in English only.');
      return;
    }
    inp.classList.remove('bad');
    var u = me();
    var all = posts();
    var t = all.filter(function (x) { return x.id === pid; })[0];
    if (!t) return;
    t.comments = t.comments || [];
    t.comments.push({ uid: u.id, uname: u.name, text: txt, time: Date.now() });
    write(K_POSTS, all);
    renderFeed();
  }

  function renderPreviews() {
    var box = document.getElementById('previews');
    box.innerHTML = '';
    pendingImgs.forEach(function (src, i) {
      var d = document.createElement('div');
      d.className = 'pv';
      d.innerHTML = '<img src="' + src + '"><button>×</button>';
      d.querySelector('button').onclick = function () {
        pendingImgs.splice(i, 1); renderPreviews();
      };
      box.appendChild(d);
    });
  }

  function renderFeed() {
    var u = me();
    var feed = document.getElementById('feed');
    var list = posts();
    var empty = document.getElementById('emptyTip');
    if (empty) empty.classList.toggle('hide', list.length > 0);
    feed.innerHTML = '';

    list.forEach(function (p) {
      var liked = p.likes.indexOf(u.id) > -1;
      var el = document.createElement('article');
      el.className = 'post';
      el.dataset.pid = p.id;

      var imgsHTML = '';
      if (p.imgs && p.imgs.length) {
        imgsHTML = '<div class="p-imgs">' + p.imgs.map(function (s) {
          return '<img src="' + s + '">';
        }).join('') + '</div>';
      }

      var cmtHTML = (p.comments || []).map(function (c, ci) {
        return '<div class="cmt">' +
          avatarHTML(c.uid, c.uname) +
          '<div class="cmt-body"><div class="cmt-name">' + esc(c.uname) + '</div>' +
          '<div class="cmt-text">' + esc(c.text) + '</div></div>' +
          (c.uid === u.id ? '<button class="cmt-del" data-ci="' + ci + '">✕</button>' : '') +
          '</div>';
      }).join('');

      var open = commentOpen[p.id];
      var canDel = (p.uid === u.id || u.role === 'Admin');

      el.innerHTML =
        '<div class="post-head">' + avatarHTML(p.uid, p.uname) +
          '<div><div class="p-name">' + esc(p.uname) + '</div>' +
          '<div class="p-time">' + timeAgo(p.time) + '</div></div>' +
          (canDel ? '<button class="p-del" type="button">Delete</button>' : '') +
        '</div>' +
        '<div class="p-text">' + esc(p.text) + '</div>' + imgsHTML +
        '<div class="p-bar">' +
          '<button class="like ' + (liked ? 'liked' : '') + '"><span>' + (liked ? '♥' : '♡') + '</span> ' + p.likes.length + '</button>' +
          '<button class="cmt-toggle">💬 ' + (p.comments || []).length + '</button>' +
        '</div>' +
        (open ? '<div class="comments">' + cmtHTML +
          '<div class="cmt-input"><input placeholder="Write a comment..." maxlength="300"><button class="cmt-send">Send</button></div>' +
          '</div>' : '');

      el.querySelectorAll('.p-imgs img').forEach(function (im) {
        im.onclick = function () {
          document.getElementById('lbImg').src = im.src;
          document.getElementById('lightbox').classList.add('show');
        };
      });

      feed.appendChild(el);
    });
  }

  function openAvatarModal() {
    document.getElementById('avatarModal').classList.add('show');
  }
  function closeAvatarModal() {
    document.getElementById('avatarModal').classList.remove('show');
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  return {
    login: login, logout: logout, clearAll: clearAll,
    initPage: initPage, me: me
  };
})();

/* 删除兜底：document 捕获阶段，手动爬父节点，不依赖 closest 和 WC 内部状态 */
document.addEventListener('click', function (e) {
  var t = e.target;
  while (t && t !== document) {
    if (t.classList && t.classList.contains('p-del')) {
      var card = null, n = t;
      while (n && n !== document) {
        if (n.classList && n.classList.contains('post')) { card = n; break; }
        n = n.parentNode;
      }
      if (!card) return;
      var pid = card.getAttribute('data-pid');
      if (!pid) return;

      var cur = null;
      try { cur = JSON.parse(localStorage.getItem('wc_user')); } catch (x) {}
      if (!cur) { alert('Please sign in again.'); return; }

      var list = [];
      try { list = JSON.parse(localStorage.getItem('wc_posts') || '[]'); } catch (x) { list = []; }
      var target = null;
      for (var i = 0; i < list.length; i++) { if (list[i].id === pid) { target = list[i]; break; } }
      if (!target) return;

      if (target.uid !== cur.id && cur.role !== 'Admin') {
        alert('You can only delete your own posts.');
        return;
      }
      if (!confirm('Delete this post?')) return;

      var kept = list.filter(function (x) { return x.id !== pid; });
      localStorage.setItem('wc_posts', JSON.stringify(kept));
      location.reload();
      return;
    }
    t = t.parentNode;
  }
}, true);
