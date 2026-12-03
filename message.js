// Firebaseを使うための読み込み（バージョン13.4.0）
// ここのURLは消さない
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  query,
  orderBy,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

// 自分のFirebaseプロジェクトの設定（コンソールからコピーしたやつ）
const firebaseConfig = {
  apiKey: "AIzaSyBouKVoy9N0_eKNs0TVBdf8oTBndgpFMHg",
  authDomain: "chatapp-17ab4.firebaseapp.com",
  projectId: "chatapp-17ab4",
  storageBucket: "chatapp-17ab4.firebasestorage.app",
  messagingSenderId: "26094176561",
  appId: "1:26094176561:web:89326d2e4d82b2d3c3c810"
};

// Firebaseを動かす準備
const app = initializeApp(firebaseConfig);
const db = getFirestore(app); // データベース用
const auth = getAuth(app); // ログイン認証用
const provider = new GoogleAuthProvider(); // Googleログインを使う設定
const chatRef = collection(db, "chat"); // Firestoreの「chat」コレクションを指定


// HTMLのタグをJSで使えるように持ってくる
const loginScreen = document.getElementById("login-screen");
const chatApp = document.getElementById("chat-app");
const googleLoginBtn = document.getElementById("google-login-btn");
const logoutBtn = document.getElementById("logout-btn");
const userPhoto = document.getElementById("user-photo");
const userName = document.getElementById("user-name");
const textInput = document.getElementById("text");
const sendBtn = document.getElementById("send");
const output = document.getElementById("output");

// 背景変更に使うボタンとファイル選択タグ
const bgBtn = document.getElementById("bg-btn");
const bgInput = document.getElementById("bg-input");

// 今ログインしてる人の情報とかを入れる変数（最初は空にしておく）
let currentUser = null;
let unsubscribeChat = null;


// 背景を好きな写真に変える処理

// 前に選んだ写真がブラウザに保存されてたら、最初から背景にする
const savedBg = localStorage.getItem("chatBg");
if (savedBg) {
  chatApp.style.backgroundImage = "url(" + savedBg + ")";
}

// 「背景」ボタンを押したら、隠してあるファイル選択をクリックしたことにする
bgBtn.addEventListener("click", function() {
  bgInput.click();
});

// 写真が選ばれたときに動く処理
bgInput.addEventListener("change", function(e) {
  // 選ばれた1枚目の写真を取り出す
  const file = e.target.files[0];
  if (!file) {
    return;
  }

  // 写真を読み込むための道具を作る
  const reader = new FileReader();

  // 写真の読み込みが終わったら動くところ
  reader.onload = function(event) {
    const imageUrl = event.target.result;

    // チャット画面の背景にその写真をセットする
    chatApp.style.backgroundImage = "url(" + imageUrl + ")";

    // リロードしても消えないようにブラウザに保存しておく
    try {
      localStorage.setItem("chatBg", imageUrl);
    } catch (err) {
      // 写真のデータが大きすぎると保存できないことがあるのでメモだけ出す
      console.log("画像が大きくて保存できなかった:", err);
    }
  };

  // 実際に写真を読み込むスタート
  reader.readAsDataURL(file);
});


// Googleログインとログアウトの処理

// 「Googleでログイン」ボタンを押したとき
googleLoginBtn.addEventListener("click", async function() {
  try {
    // ポップアップ画面を出してGoogleログインする
    await signInWithPopup(auth, provider);
    console.log("ログイン成功");
  } catch (error) {
    console.log("ログインエラー:", error);
    alert("ログインに失敗しました: " + error.code);
  }
});

// 「ログアウト」ボタンを押したとき
logoutBtn.addEventListener("click", async function() {
  await signOut(auth);
  console.log("ログアウトした");
});

// ログイン状態が変わったのを自動でチェックしてくれる機能
onAuthStateChanged(auth, function(user) {
  if (user) {
    // ログインできたとき
    currentUser = user;
    userName.textContent = user.displayName || "ゲスト"; // Googleの名前を表示
    userPhoto.src = user.photoURL || "https://placehold.co/36x36?text=U"; // Googleのアイコンを表示

    // ログイン画面を隠して、チャット画面を出す
    loginScreen.classList.add("hidden");
    chatApp.classList.remove("hidden");

    // チャットの読み込みをスタートする
    startChatSync();
  } else {
    // ログインしてないとき（またはログアウトしたとき）
    currentUser = null;
    if (unsubscribeChat) {
      unsubscribeChat();
      unsubscribeChat = null;
    }

    // チャット画面を隠して、ログイン画面を出す
    chatApp.classList.add("hidden");
    loginScreen.classList.remove("hidden");
  }
});


// メッセージをデータベース（Firestore）に送る処理
async function sendMessage() {
  const text = textInput.value.trim(); // 前後の空白を消す
  // 文字が空っぽか、ログインしてなかったら何もしない
  if (!text || !currentUser) {
    return;
  }

  try {
    // Firestoreの「chat」にデータを1件追加する
    await addDoc(chatRef, {
      uid: currentUser.uid, // 誰が送ったか判別するためのID
      name: currentUser.displayName || "匿名",
      photoURL: currentUser.photoURL || "",
      text: text,
      time: serverTimestamp() // サーバーの現在時刻を入れる
    });

    // 送ったら入力欄を空っぽにしてカーソルを戻す
    textInput.value = "";
    textInput.focus();
  } catch (error) {
    console.log("送信エラー:", error);
    alert("送信に失敗しました。Consoleを確認してください。");
  }
}

// 送信ボタンを押したら送る
sendBtn.addEventListener("click", sendMessage);

// Enterキーを押したときにも送れるようにする
textInput.addEventListener("keydown", function(e) {
  // 日本語変換のEnter（isComposing）では送らないようにする
  if (e.key === "Enter" && !e.isComposing) {
    sendMessage();
  }
});


// データベースからメッセージを受け取って画面に表示する
function startChatSync() {
  if (unsubscribeChat) {
    unsubscribeChat();
  }

  // 時間の古い順（asc）に並べる
  const q = query(chatRef, orderBy("time", "asc"));

  // onSnapshotを使うと、誰かが送信した瞬間にリアルタイムで画面が更新される
  unsubscribeChat = onSnapshot(q, function(snapshot) {
    // 一旦画面のリストをリセットする（消さないと2重に表示される）
    output.innerHTML = "";

    snapshot.forEach(function(docSnap) {
      const data = docSnap.data();

      // 自分のIDと同じかどうかチェック（trueなら自分、falseなら相手）
      const isMe = currentUser && data.uid === currentUser.uid;

      // liタグを作ってクラスをつける
      const li = document.createElement("li");
      li.className = "message-item " + (isMe ? "me" : "other");

      // 相手のメッセージのときだけ左にアイコンを出す
      if (!isMe) {
        const avatar = document.createElement("img");
        avatar.className = "msg-avatar";
        avatar.src = data.photoURL || "https://placehold.co/36x36?text=U";
        avatar.alt = data.name || "";
        li.appendChild(avatar);
      }

      const body = document.createElement("div");
      body.className = "msg-body";

      // 相手のときだけ名前も表示する
      if (!isMe) {
        const nameEl = document.createElement("div");
        nameEl.className = "sender-name";
        nameEl.textContent = data.name || "匿名";
        body.appendChild(nameEl);
      }

      const row = document.createElement("div");
      row.className = "bubble-row";

      // メッセージ本文（吹き出し）
      const bubble = document.createElement("div");
      bubble.className = "bubble";
      bubble.textContent = data.text;

      const meta = document.createElement("div");
      meta.className = "meta";

      // 時間（何時何分）を表示する処理
      const timeEl = document.createElement("span");
      timeEl.className = "time";
      if (data.time && typeof data.time.toDate === "function") {
        const date = data.time.toDate();
        timeEl.textContent = date.toLocaleTimeString("ja-JP", {
          hour: "2-digit",
          minute: "2-digit"
        });
      }
      meta.appendChild(timeEl);

      // どのメッセージにも「削除」ボタンをつける
      const delBtn = document.createElement("button");
      delBtn.className = "delete-btn";
      delBtn.textContent = "削除";

      // 削除ボタンを押したらFirestoreからデータを消す
      delBtn.addEventListener("click", async function() {
        await deleteDoc(doc(db, "chat", docSnap.id));
      });

      meta.appendChild(delBtn);

      // 作ったパーツを合体させて画面に追加する
      row.appendChild(bubble);
      row.appendChild(meta);
      body.appendChild(row);
      li.appendChild(body);
      output.appendChild(li);
    });

    // いちばん下（最新メッセージ）まで自動でスクロールする
    output.scrollTop = output.scrollHeight;
  });
}