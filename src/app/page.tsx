import { redirect } from "next/navigation";

export default function Home() {
  // 루트 경로는 챗봇 페이지로 리다이렉트 (손님용)
  redirect("/chat");
}

