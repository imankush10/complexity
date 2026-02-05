export type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: string;
  queries?: string[];
};

export type Chat = {
  id: string;
  title: string;
  messages: Message[];
};
