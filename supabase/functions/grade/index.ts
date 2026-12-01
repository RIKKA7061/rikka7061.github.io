// =====================================================================
//  Eleven Prompt 채점 서버 (Supabase Edge Function 이름: grade)
//
//  하는 일: 응시자가 쓴 프롬프트를 Claude Haiku 5.5 로 실제 실행 → 출력이 채점 규칙에 맞는지 확인 → 기록
//   - mode "run"    : 공개된 예시 테스트로만 실행 (연습)
//   - mode "submit" : 예시 + 숨은 테스트 전부 채점 → 점수가 랭킹에 반영
//
//  필요한 비밀 값 (Supabase → Edge Functions → Secrets)
//   - ANTHROPIC_API_KEY   : Anthropic 콘솔에서 만든 API 키 (필수)
//   - DAILY_RUNS          : 한 사람이 하루에 '예시 실행'할 수 있는 횟수 (선택, 기본 30)
//   - DAILY_SUBMITS       : 한 사람이 하루에 제출할 수 있는 횟수 (선택, 기본 20)
//   - GLOBAL_DAILY_CALLS  : 사이트 전체가 하루에 AI 를 부를 수 있는 횟수, 예산 보호용 (선택, 기본 5000)
//  SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY 는 Supabase 가 자동으로 넣어 준다.
// =====================================================================
import Anthropic from "npm:@anthropic-ai/sdk@1.8.0";
import { createClient } from "npm:@supabase/supabase-js@2.119.0";

const MODEL = "claude-haiku-5-5";
const MAX_OUTPUT_TOKENS = 1024;

const num = (v: string | undefined, d: number) => (v && /^\d+$/.test(v) ? parseInt(v, 10) : d);
const env = (k: string) => (typeof Deno !== "undefined" ? Deno.env.get(k) : undefined);

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });

// =====================================================================
//  채점 규칙
// =====================================================================
type Check = { type: string; msg?: string; [k: string]: unknown };
type Verdict = { pass: boolean; reasons: string[] };

// 비교용으로 다듬기: 띄어쓰기 없애고 소문자로
export const norm = (s: unknown) => String(s ?? "").normalize("NFC").toLowerCase().replace(/\s+/g, "");
const lines = (t: string) => t.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

// 출력 속 JSON 찾기 (```json ``` 로 감싸도, 앞뒤에 말이 붙어도)
export function extractJson(text: string): { ok: boolean; value?: unknown } {
  const t = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try { return { ok: true, value: JSON.parse(t) }; } catch (_) { /* 아래에서 다시 시도 */ }
  const starts = [t.indexOf("["), t.indexOf("{")].filter((i) => i >= 0).sort((a, b) => a - b);
  for (const s of starts) {
    const close = t[s] === "[" ? "]" : "}";
    for (let e = t.lastIndexOf(close); e > s; e = t.lastIndexOf(close, e - 1)) {
      try { return { ok: true, value: JSON.parse(t.slice(s, e + 1)) }; } catch (_) { /* 더 짧게 */ }
    }
  }
  return { ok: false };
}

// "3,300,000", "3300000원" 같은 글자도 숫자로
function asNumber(v: unknown): number | null {
  if (typeof v === "number") return v;
  if (typeof v === "string" && /^\s*-?[\d,]+(\.\d+)?\s*원?\s*$/.test(v)) return Number(v.replace(/[,원\s]/g, ""));
  return null;
}

// 정답(exp)과 출력(act) 비교. 문자열 앞 "~" 는 '포함하면 맞음', 배열은 순서 상관없음
export function same(exp: unknown, act: unknown): boolean {
  if (exp === null) return act === null || act === undefined || ["null", "없음", "미정", ""].includes(norm(act));
  if (typeof exp === "number") return asNumber(act) === exp;
  if (typeof exp === "boolean") return act === exp;
  if (typeof exp === "string") {
    if (act === null || act === undefined || typeof act === "object") return false;
    return exp.startsWith("~") ? norm(act).includes(norm(exp.slice(1))) : norm(act) === norm(exp);
  }
  if (Array.isArray(exp)) {
    if (!Array.isArray(act) || act.length !== exp.length) return false;
    const used = new Array(act.length).fill(false);
    const match = (i: number): boolean => {
      if (i === exp.length) return true;
      for (let j = 0; j < act.length; j++) {
        if (!used[j] && same(exp[i], act[j])) { used[j] = true; if (match(i + 1)) return true; used[j] = false; }
      }
      return false;
    };
    return match(0);
  }
  if (typeof exp === "object") {
    if (!act || typeof act !== "object" || Array.isArray(act)) return false;
    const keys = Object.keys(act as Record<string, unknown>);
    return Object.entries(exp as Record<string, unknown>).every(([k, v]) => {
      const ak = keys.find((x) => norm(x) === norm(k));
      return ak !== undefined ? same(v, (act as Record<string, unknown>)[ak]) : v === null;
    });
  }
  return false;
}

// 규칙 하나 검사. detail 은 예시 테스트에서만 보여 준다 (숨은 테스트의 정답이 새지 않게)
function checkOne(text: string, c: Check): { pass: boolean; msg: string; detail?: string } {
  const out = text.trim();
  const fail = (msg: string, detail?: string) => ({ pass: false, msg: c.msg || msg, detail });
  const ok = { pass: true, msg: "" };
  switch (c.type) {
    case "json": {
      const j = extractJson(out);
      if (!j.ok) return fail("JSON 형식으로 출력되지 않았어요");
      return same(c.expect, j.value) ? ok : fail("JSON 내용이 정답과 달라요", "기대한 값: " + JSON.stringify(c.expect));
    }
    case "label": {
      const clean = out.replace(/^[\s"'`“”‘’\[(【「*]+|[\s"'`“”‘’\])】」.。!,:*]+$/g, "");
      if (norm(clean) === norm(c.expect)) return ok;
      const labels = (c.labels as string[]) || [];
      return labels.some((l) => norm(clean) === norm(l))
        ? fail("분류가 틀렸어요", `출력: ${clean} · 정답: ${c.expect}`)
        : fail("정해진 낱말 하나만 출력하지 않았어요", "출력: " + clean.slice(0, 40));
    }
    case "contains": {
      const missing = ((c.all as (string | string[])[]) || []).filter((item) => {
        const alts = Array.isArray(item) ? item : [item];
        return !alts.some((a) => norm(out).includes(norm(a)));
      });
      return missing.length ? fail("꼭 들어가야 할 내용이 빠졌어요", "빠진 내용: " + missing.map((m) => (Array.isArray(m) ? m[0] : m)).join(", ")) : ok;
    }
    case "not_contains": {
      const found = ((c.any as string[]) || []).filter((w) => norm(out).includes(norm(w)));
      return found.length ? fail("쓰면 안 되는 말이 들어 있어요", "들어 있는 말: " + found.join(", ")) : ok;
    }
    case "max_chars": {
      const n = [...out].length;
      return n <= (c.n as number) ? ok : fail(`${c.n}자를 넘었어요`, `${n}자 (최대 ${c.n}자)`);
    }
    case "lines": {
      const n = lines(out).length;
      const good = c.n !== undefined ? n === c.n : n >= ((c.min as number) ?? 0) && n <= ((c.max as number) ?? Infinity);
      return good ? ok : fail("줄 수가 맞지 않아요", `${n}줄`);
    }
    case "line_max_chars": {
      const long = lines(out).filter((l) => [...l].length > (c.n as number));
      return long.length ? fail(`${c.n}자가 넘는 줄이 있어요`, long.map((l) => `${[...l].length}자: ${l.slice(0, 30)}…`).join(" / ")) : ok;
    }
    case "line_prefix": {
      const bad = lines(out).filter((l) => !l.startsWith(c.prefix as string));
      return bad.length ? fail(`'${c.prefix}'로 시작하지 않는 줄이 있어요`, "예: " + bad[0].slice(0, 40)) : ok;
    }
    case "regex": {
      let re: RegExp;
      try { re = new RegExp(c.pattern as string, (c.flags as string) || ""); } catch (_) { return fail("채점 규칙 오류"); }
      return re.test(out) ? ok : fail("형식이 규칙과 달라요");
    }
    case "table_rows": {
      const rows = lines(out).filter((l) => l.startsWith("|"));
      const body = rows.filter((l) => !/^\|[\s:|-]+\|?$/.test(l)).slice(1); // 구분줄 · 머리줄 빼기
      return body.length === c.n ? ok : fail("표의 줄 수가 맞지 않아요", `내용 ${body.length}줄 (정답 ${c.n}줄)`);
    }
    default:
      return fail("알 수 없는 채점 규칙: " + c.type);
  }
}

export function grade(text: string, checks: Check[], showDetail: boolean): Verdict {
  const reasons: string[] = [];
  for (const c of checks) {
    const r = checkOne(text, c);
    if (!r.pass) reasons.push(showDetail && r.detail ? `${r.msg} (${r.detail})` : r.msg);
  }
  return { pass: reasons.length === 0, reasons };
}

// 프롬프트의 {{input}} 자리에 테스트 입력 넣기. 자리가 없으면 맨 끝에 붙인다
export const fill = (prompt: string, input: string) =>
  prompt.includes("{{input}}") ? prompt.split("{{input}}").join(input) : `${prompt}\n\n---\n${input}`;

// =====================================================================
//  서버
// =====================================================================
function serviceKey(): string | undefined {
  const k = env("SUPABASE_SERVICE_ROLE_KEY");
  if (k) return k;
  try { const m = JSON.parse(env("SUPABASE_SECRET_KEYS") || "{}"); return m.default || Object.values(m)[0] as string; } catch (_) { return undefined; }
}
// 한국 시간 오늘 0시 (하루 사용량 계산)
function todayStartKst(): string {
  const k = new Date(Date.now() + 9 * 3600e3); k.setUTCHours(0, 0, 0, 0);
  return new Date(k.getTime() - 9 * 3600e3).toISOString();
}

class Fail extends Error { constructor(public status: number, msg: string) { super(msg); } }

async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reply({ error: "POST 로 보내 주세요" }, 405);
  try {
    const url = env("SUPABASE_URL"), sk = serviceKey(), apiKey = env("ANTHROPIC_API_KEY");
    if (!url || !sk) throw new Fail(500, "서버 설정이 덜 됐어요 (Supabase 키)");
    if (!apiKey) throw new Fail(500, "서버 설정이 덜 됐어요 (ANTHROPIC_API_KEY 비밀 값을 넣어 주세요)");
    const admin = createClient(url, sk, { auth: { persistSession: false, autoRefreshToken: false } });

    // 누가 보냈는지
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u, error: ue } = await admin.auth.getUser(token);
    if (ue || !u?.user) throw new Fail(401, "다시 로그인해 주세요");
    const uid = u.user.id;

    // 무엇을 채점할지
    const body = await req.json().catch(() => ({}));
    const mode = body.mode === "submit" ? "submit" : "run";
    const pid = String(body.problem_id || "");
    const prompt = String(body.prompt ?? "");
    if (!prompt.trim()) throw new Fail(400, "프롬프트를 적어 주세요");

    const { data: problem } = await admin.from("problems").select("id, max_prompt_chars, published").eq("id", pid).maybeSingle();
    if (!problem || !problem.published) throw new Fail(404, "없는 문제예요");
    if ([...prompt].length > problem.max_prompt_chars) throw new Fail(400, `프롬프트는 ${problem.max_prompt_chars}자까지 쓸 수 있어요`);
    const { data: prof } = await admin.from("profiles").select("id").eq("id", uid).maybeSingle();
    if (!prof) throw new Fail(400, "프로필을 먼저 만들어 주세요");

    // 하루 사용량 (한 사람 + 사이트 전체)
    const since = todayStartKst();
    const limit = mode === "submit" ? num(env("DAILY_SUBMITS"), 20) : num(env("DAILY_RUNS"), 30);
    const mine = await admin.from("submissions").select("id", { count: "exact", head: true }).eq("user_id", uid).eq("kind", mode).gte("created_at", since);
    if ((mine.count ?? 0) >= limit) throw new Fail(429, `오늘 ${mode === "submit" ? "제출" : "실행"} 횟수(${limit}번)를 다 썼어요. 내일 다시 도전해 주세요!`);
    const allSub = await admin.from("submissions").select("id", { count: "exact", head: true }).eq("kind", "submit").gte("created_at", since);
    const allRun = await admin.from("submissions").select("id", { count: "exact", head: true }).eq("kind", "run").gte("created_at", since);
    if ((allSub.count ?? 0) * 5 + (allRun.count ?? 0) >= num(env("GLOBAL_DAILY_CALLS"), 5000))
      throw new Fail(503, "오늘 사이트 전체 사용량이 가득 찼어요. 내일 다시 열려요!");

    // 테스트 가져오기 (숨은 테스트는 여기서만 읽는다)
    let q = admin.from("problem_tests").select("idx, is_sample, input, checks").eq("problem_id", pid).order("idx");
    if (mode === "run") q = q.eq("is_sample", true);
    const { data: tests, error: te } = await q;
    if (te || !tests?.length) throw new Fail(500, "테스트를 불러오지 못했어요");

    // 테스트마다 AI 실행 → 채점 (동시에)
    const client = new Anthropic({ apiKey });
    let inTok = 0, outTok = 0;
    const results = await Promise.all(tests.map(async (t) => {
      try {
        const res = await client.messages.create({
          model: MODEL,
          max_tokens: MAX_OUTPUT_TOKENS,
          thinking: { type: "disabled" },      // 시험은 프롬프트 실력만 보도록 생각 단계 없이 (비용도 절약)
          output_config: { effort: "low" },
          messages: [{ role: "user", content: fill(prompt, t.input) }],
        });
        inTok += res.usage?.input_tokens ?? 0; outTok += res.usage?.output_tokens ?? 0;
        if (res.stop_reason === "refusal") return { idx: t.idx, sample: t.is_sample, pass: false, reasons: ["AI가 답변을 거절했어요"], output: t.is_sample ? "" : undefined };
        const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
        const v = grade(text, t.checks as Check[], t.is_sample);
        if (res.stop_reason === "max_tokens") { v.pass = false; v.reasons.push("출력이 너무 길어 중간에 잘렸어요"); }
        return { idx: t.idx, sample: t.is_sample, ...v, output: t.is_sample ? text : undefined };
      } catch (e) {
        if (e instanceof Anthropic.RateLimitError) throw new Fail(429, "지금 사용자가 많아요. 잠시 후 다시 해 주세요");
        if (e instanceof Anthropic.AuthenticationError) throw new Fail(500, "서버의 AI 키가 올바르지 않아요");
        if (e instanceof Anthropic.APIError) return { idx: t.idx, sample: t.is_sample, pass: false, reasons: [`AI 호출 오류 (${e.status ?? "?"})`] };
        throw e;
      }
    }));

    const passed = results.filter((r) => r.pass).length, total = results.length;
    const score = Math.round((passed / total) * 100);
    // 기록 (숨은 테스트의 출력은 남기지 않는다)
    const { data: saved, error: se } = await admin.from("submissions").insert({
      user_id: uid, problem_id: pid, kind: mode, prompt, score, passed, total,
      details: results.map((r) => ({ idx: r.idx, sample: r.sample, pass: r.pass, reasons: r.reasons, output: r.sample ? r.output : undefined })),
      input_tokens: inTok, output_tokens: outTok,
    }).select("id, created_at").single();
    if (se) throw new Fail(500, "기록을 저장하지 못했어요: " + se.message);

    return reply({
      kind: mode, score, passed, total, results, submission_id: saved.id, created_at: saved.created_at,
      tokens: { input: inTok, output: outTok }, left: limit - (mine.count ?? 0) - 1,
    });
  } catch (e) {
    if (e instanceof Fail) return reply({ error: e.message }, e.status);
    console.error(e);
    return reply({ error: "채점 중에 문제가 생겼어요. 잠시 후 다시 해 주세요" }, 500);
  }
}

// 테스트할 때는 서버를 띄우지 않는다 (globalThis.__GRADE_TEST__)
if (!(globalThis as Record<string, unknown>).__GRADE_TEST__) Deno.serve(handle);
export { handle };
