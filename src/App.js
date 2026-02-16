import React, { useState, useEffect } from "react";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
  signInWithCustomToken,
} from "firebase/auth";
import {
  getFirestore,
  collection,
  addDoc,
  onSnapshot,
  deleteDoc,
  doc,
} from "firebase/firestore";
import {
  CheckCircle,
  Users,
  AlertCircle,
  Clock,
  ExternalLink,
  Laptop,
  ShieldCheck,
  Trash2,
  X,
  Loader2,
} from "lucide-react";

/**
 * [배포 전 필수 확인]
 * 1. Firebase 콘솔에서 '익명 로그인'을 활성화했는지 확인하세요.
 * 2. Firestore 보안 규칙이 읽기/쓰기를 허용하는지 확인하세요.
 */
const firebaseConfig = {
  apiKey: "AIzaSyDt8QkJ_l1v8Qg0HbQunwrQ4Z5ry7662Y0",
  authDomain: "ailab-forum.firebaseapp.com",
  projectId: "ailab-forum",
  storageBucket: "ailab-forum.firebasestorage.app",
  messagingSenderId: "654151895233",
  appId: "1:654151895233:web:9214acb8a61fad32396c40",
  measurementId: "G-R7JSBGRQSH",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = "ailab-forum-2026-v1"; // 앱 고유 ID

const App = () => {
  const [user, setUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [registrations, setRegistrations] = useState([]);
  const [formData, setFormData] = useState({
    name: "",
    department: "",
    email: "",
  });
  const [agreed, setAgreed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState({ message: "", type: "" });
  const [currentTime, setCurrentTime] = useState(new Date());

  const [isAdminView, setIsAdminView] = useState(false);
  const [isTestMode, setIsTestMode] = useState(true); // 테스트를 위해 기본 ON

  const MAX_CAPACITY = 10;
  const START_DATE = new Date("2026-02-24T09:00:00");

  // 1. Firebase 인증 (Rule 3)
  useEffect(() => {
    const initAuth = async () => {
      setIsAuthLoading(true);
      try {
        if (
          typeof __initial_auth_token !== "undefined" &&
          __initial_auth_token
        ) {
          try {
            // 커스텀 토큰 시도
            await signInWithCustomToken(auth, __initial_auth_token);
          } catch (tokenError) {
            // 토큰 불일치 시 익명 로그인으로 폴백
            console.warn(
              "Custom token mismatch or error, falling back to anonymous login."
            );
            await signInAnonymously(auth);
          }
        } else {
          await signInAnonymously(auth);
        }
      } catch (error) {
        console.error("Auth failed:", error);
        setStatus({
          message: "인증 실패: 콘솔에서 익명 로그인을 활성화하세요.",
          type: "error",
        });
      } finally {
        setIsAuthLoading(false);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        setIsAuthLoading(false);
        setStatus({ message: "", type: "" });
      }
    });
    return () => unsubscribe();
  }, []);

  // 2. 실시간 데이터 가져오기 (Rule 1 & 2)
  useEffect(() => {
    if (!user) return;

    // Rule 1: 지정된 경로 사용
    const registrationsRef = collection(
      db,
      "artifacts",
      appId,
      "public",
      "data",
      "registrations"
    );

    const unsubscribe = onSnapshot(
      registrationsRef,
      (snapshot) => {
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        // Rule 2: 메모리 내 정렬
        data.sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt));
        setRegistrations(data);
      },
      (error) => {
        console.error("Firestore error:", error);
        setStatus({
          message: "데이터 연결 오류가 발생했습니다.",
          type: "error",
        });
      }
    );

    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => {
      unsubscribe();
      clearInterval(timer);
    };
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user || isSubmitting) return;
    if (!agreed) {
      setStatus({
        message: "숙지사항 확인 버튼을 체크해 주세요.",
        type: "error",
      });
      return;
    }
    if (registrations.length >= MAX_CAPACITY) {
      setStatus({
        message: "죄송합니다. 선착순 접수가 마감되었습니다.",
        type: "error",
      });
      return;
    }

    setIsSubmitting(true);
    setStatus({ message: "", type: "" });

    try {
      await addDoc(
        collection(db, "artifacts", appId, "public", "data", "registrations"),
        {
          ...formData,
          userId: user.uid,
          submittedAt: new Date().toISOString(),
        }
      );
      setStatus({ message: "신청이 완료되었습니다!", type: "success" });
      setFormData({ name: "", department: "", email: "" });
      setAgreed(false);
      setTimeout(() => setStatus({ message: "", type: "" }), 5000);
    } catch (error) {
      setStatus({ message: `접수 실패: ${error.message}`, type: "error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("이 항목을 삭제하시겠습니까?")) return;
    try {
      await deleteDoc(
        doc(db, "artifacts", appId, "public", "data", "registrations", id)
      );
    } catch (error) {
      console.error(error);
    }
  };

  const isStarted = isTestMode || currentTime >= START_DATE;
  const isFull = registrations.length >= MAX_CAPACITY;
  const currentCount = registrations.length;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 font-sans text-slate-900">
      {/* 관리 도구 바 */}
      <div className="mb-6 flex gap-3 animate-in fade-in slide-in-from-top-4 duration-500">
        <button
          onClick={() => setIsTestMode(!isTestMode)}
          className={`text-[10px] px-4 py-2 rounded-full shadow-sm font-black transition-all ${
            isTestMode
              ? "bg-amber-500 text-white"
              : "bg-white text-slate-400 border border-slate-200"
          }`}
        >
          테스트 모드: {isTestMode ? "ON" : "OFF"}
        </button>
        <button
          onClick={() => setIsAdminView(!isAdminView)}
          className={`text-[10px] px-4 py-2 rounded-full shadow-sm font-black transition-all ${
            isAdminView
              ? "bg-indigo-600 text-white"
              : "bg-white text-indigo-600 border border-indigo-100"
          }`}
        >
          {isAdminView ? "신청 페이지로 가기" : "관리자 명단 확인"}
        </button>
      </div>

      <div className="max-w-md w-full bg-white rounded-[2.5rem] shadow-2xl overflow-hidden border border-slate-100">
        {isAdminView ? (
          /* 관리자 뷰 */
          <div className="p-8">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-black flex items-center gap-2">
                <ShieldCheck className="text-indigo-600" /> 접수 명단
              </h2>
              <span className="bg-indigo-50 text-indigo-700 text-xs px-3 py-1 rounded-full font-bold">
                {currentCount} / {MAX_CAPACITY}
              </span>
            </div>
            <div className="space-y-3 max-h-[450px] overflow-y-auto pr-2">
              {registrations.map((reg, i) => (
                <div
                  key={reg.id}
                  className="flex justify-between items-center p-4 bg-slate-50 rounded-2xl border border-slate-100 group transition-all hover:border-indigo-200"
                >
                  <div className="flex flex-col">
                    <span className="text-[10px] text-slate-400 font-bold tracking-wider uppercase mb-0.5">
                      #{i + 1} Registered
                    </span>
                    <span className="font-black text-slate-800">
                      {reg.name}{" "}
                      <span className="text-sm font-medium text-slate-500 ml-1">
                        | {reg.department}
                      </span>
                    </span>
                  </div>
                  <button
                    onClick={() => handleDelete(reg.id)}
                    className="p-2 text-slate-300 hover:text-rose-500 transition-colors"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))}
              {registrations.length === 0 && (
                <div className="text-center py-24 bg-slate-50 rounded-[2rem] border-2 border-dashed border-slate-200">
                  <Users className="mx-auto text-slate-300 mb-2" size={32} />
                  <p className="text-slate-400 font-bold text-sm tracking-tight">
                    아직 신청자가 없습니다.
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* 사용자 신청 뷰 */
          <>
            <div className="bg-indigo-700 p-10 text-white relative overflow-hidden">
              <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -mr-20 -mt-20 blur-3xl"></div>
              <h1 className="text-4xl font-black mb-2 tracking-tighter italic">
                AiLab Forum
              </h1>
              <p className="opacity-80 text-sm font-medium tracking-wide">
                사내 AI 역량 강화 포럼 참가 신청
              </p>
            </div>

            <div className="p-8">
              {/* 접수 현황 바 */}
              <div className="mb-8 p-6 bg-indigo-50/50 rounded-3xl border border-indigo-100 shadow-sm">
                <div className="flex justify-between text-sm font-black mb-3 text-indigo-900 tracking-tight">
                  <span className="flex items-center gap-2">
                    <Users size={16} /> 실시간 신청 현황
                  </span>
                  <span
                    className={isFull ? "text-rose-600" : "text-indigo-600"}
                  >
                    {currentCount} / {MAX_CAPACITY}명
                  </span>
                </div>
                <div className="w-full bg-white h-4 rounded-full overflow-hidden shadow-inner border border-indigo-100/30">
                  <div
                    className={`h-full transition-all duration-1000 ease-out ${
                      isFull
                        ? "bg-rose-500 shadow-[0_0_15px_rgba(244,63,94,0.4)]"
                        : "bg-indigo-600"
                    }`}
                    style={{
                      width: `${Math.min(
                        (currentCount / MAX_CAPACITY) * 100,
                        100
                      )}%`,
                    }}
                  ></div>
                </div>
                {isFull && (
                  <p className="mt-4 text-xs text-rose-600 font-black text-center animate-bounce">
                    준비된 모든 인원이 마감되었습니다.
                  </p>
                )}
              </div>

              {!isStarted ? (
                <div className="text-center py-16 space-y-4">
                  <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto shadow-inner border border-slate-100">
                    <Clock className="text-slate-300 animate-pulse" size={40} />
                  </div>
                  <h2 className="text-2xl font-black text-slate-800 tracking-tight">
                    접수 준비 중
                  </h2>
                  <p className="text-slate-400 font-bold">
                    2월 24일 오전 9시 정각에 시작됩니다.
                  </p>
                </div>
              ) : isFull ? (
                <div className="text-center py-16 space-y-4 bg-slate-50 rounded-[2.5rem] border-2 border-dashed border-slate-200">
                  <div className="w-20 h-20 bg-rose-50 rounded-full flex items-center justify-center mx-auto">
                    <X className="text-rose-500" size={40} />
                  </div>
                  <h2 className="text-2xl font-black text-slate-800">
                    접수 종료
                  </h2>
                  <p className="text-slate-500 font-bold px-8 leading-relaxed">
                    뜨거운 관심 감사드립니다.
                    <br />
                    다음 포럼에서 뵙겠습니다.
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  className="space-y-5 animate-in fade-in duration-700"
                >
                  <div className="space-y-3">
                    <input
                      required
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-4 focus:ring-indigo-100 focus:border-indigo-600 transition-all font-bold placeholder:text-slate-300"
                      placeholder="성함"
                      value={formData.name}
                      onChange={(e) =>
                        setFormData({ ...formData, name: e.target.value })
                      }
                    />
                    <input
                      required
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-4 focus:ring-indigo-100 focus:border-indigo-600 transition-all font-bold placeholder:text-slate-300"
                      placeholder="부서명"
                      value={formData.department}
                      onChange={(e) =>
                        setFormData({ ...formData, department: e.target.value })
                      }
                    />
                    <input
                      required
                      type="email"
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-4 focus:ring-indigo-100 focus:border-indigo-600 transition-all font-bold placeholder:text-slate-300"
                      placeholder="사내 이메일 주소"
                      value={formData.email}
                      onChange={(e) =>
                        setFormData({ ...formData, email: e.target.value })
                      }
                    />
                  </div>

                  {/* 숙지사항 섹션 */}
                  <div className="bg-slate-50 p-6 rounded-3xl space-y-4 border border-slate-100 shadow-inner">
                    <div className="flex items-center gap-2 mb-1">
                      <AlertCircle className="text-indigo-600" size={18} />
                      <span className="font-black text-indigo-900 text-sm">
                        참여 필수 숙지사항
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 space-y-2 font-bold leading-relaxed">
                      <p className="flex items-start gap-2">
                        <span className="text-indigo-600">1.</span>
                        <span>모임시간 숙지 : 오전 8시 부터 ~ (조정불가)</span>
                      </p>
                      <p className="flex items-start gap-2">
                        <span className="text-indigo-600">2.</span>
                        <span>
                          개인 노트북 지참 : 회사 노트북 불가
                          <br />
                          <span className="text-slate-400 font-normal text-[10px]">
                            (태블릿 가능 - 블루투스 키보드 연결 필수)
                          </span>
                        </span>
                      </p>
                    </div>
                    <label className="flex items-center gap-3 mt-4 cursor-pointer select-none p-4 bg-white rounded-2xl border border-slate-200 transition-all active:scale-95 shadow-sm hover:border-indigo-300">
                      <div
                        className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${
                          agreed
                            ? "bg-indigo-600 border-indigo-600 shadow-md shadow-indigo-200"
                            : "border-slate-200 bg-slate-50"
                        }`}
                      >
                        {agreed && (
                          <CheckCircle className="text-white" size={16} />
                        )}
                      </div>
                      <input
                        type="checkbox"
                        className="hidden"
                        checked={agreed}
                        onChange={(e) => setAgreed(e.target.checked)}
                      />
                      <span className="font-black text-xs text-slate-700">
                        위 내용을 숙지하였으며 동의합니다.
                      </span>
                    </label>
                  </div>

                  {status.message && (
                    <div
                      className={`p-4 rounded-2xl text-xs font-black flex items-center gap-2 animate-in zoom-in duration-300 shadow-sm ${
                        status.type === "success"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-rose-50 text-rose-700 border border-rose-200"
                      }`}
                    >
                      {status.type === "success" ? (
                        <CheckCircle size={16} />
                      ) : (
                        <AlertCircle size={16} />
                      )}
                      {status.message}
                    </div>
                  )}

                  <button
                    disabled={isSubmitting || isAuthLoading}
                    className={`w-full p-5 rounded-3xl font-black text-lg transition-all flex justify-center items-center gap-2 shadow-xl active:scale-95 ${
                      isSubmitting || isAuthLoading
                        ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                        : "bg-indigo-600 text-white hover:bg-indigo-700 hover:shadow-indigo-200 shadow-indigo-100"
                    }`}
                  >
                    {isAuthLoading ? (
                      <>
                        <Loader2 className="animate-spin" size={20} /> 시스템
                        연결 중...
                      </>
                    ) : isSubmitting ? (
                      <>
                        <Loader2 className="animate-spin" size={20} /> 신청서
                        처리 중...
                      </>
                    ) : (
                      <>
                        <ExternalLink size={20} /> 참가 신청 확정하기
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </>
        )}
      </div>

      {/* 푸터 메타 정보 */}
      <div className="mt-10 flex gap-4 text-[10px] text-slate-400 font-mono tracking-widest uppercase items-center">
        <span className="flex items-center gap-1">
          <ShieldCheck size={10} /> AiLab Secure Entry
        </span>
        <span>•</span>
        <span>Node: {firebaseConfig.projectId}</span>
        <span>•</span>
        <span>Session: {user?.uid?.substring(0, 6) || "..."}</span>
      </div>
    </div>
  );
};

export default App;
