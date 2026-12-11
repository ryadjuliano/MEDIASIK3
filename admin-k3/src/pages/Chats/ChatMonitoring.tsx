import { useEffect, useState } from "react";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import ComponentCard from "../../components/common/ComponentCard";
import PageMeta from "../../components/common/PageMeta";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "../../components/ui/table";
import Button from "../../components/ui/button/Button";
import { Modal } from "../../components/ui/modal";
import { useModal } from "../../hooks/useModal";
import { getAllChatThreads, getChatThreadMessages, type ChatThread, type ChatMessage } from "../../api/chatApi";

export default function ChatMonitoring() {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedThread, setSelectedThread] = useState<ChatThread | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const { isOpen, openModal, closeModal } = useModal();

  const fetchThreads = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      setThreads(await getAllChatThreads());
    } catch (err) {
      const message =
        typeof err === "object" && err !== null && "message" in err
          ? String((err as { message: unknown }).message)
          : "Gagal memuat percakapan";
      setLoadError(message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchThreads();
  }, []);

  const handleViewThread = async (thread: ChatThread) => {
    setSelectedThread(thread);
    setIsLoadingMessages(true);
    openModal();
    try {
      const { items } = await getChatThreadMessages(thread.chatId);
      setMessages(items);
    } finally {
      setIsLoadingMessages(false);
    }
  };

  return (
    <>
      <PageMeta title="Monitoring Chat | MEDIASIK3 Admin" description="Pantau percakapan HSE dan Welder" />
      <PageBreadcrumb pageTitle="Monitoring Chat" />

      <ComponentCard title="Percakapan HSE & Welder" desc="Daftar percakapan langsung antara HSE dan pekerja las">
        <div className="mb-4 flex items-center justify-between">
          <Button size="sm" variant="outline" onClick={fetchThreads} disabled={isLoading}>
            {isLoading ? "Memuat..." : "Muat Ulang"}
          </Button>
        </div>

        {loadError && (
          <div className="mb-4 rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
            {loadError}
          </div>
        )}

        <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-white/[0.05]">
          <div className="max-w-full overflow-x-auto">
            <Table>
              <TableHeader className="border-b border-gray-100 dark:border-white/[0.05]">
                <TableRow>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Welder
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    HSE
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Pesan Terakhir
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Waktu
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Aksi
                  </TableCell>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-gray-100 dark:divide-white/[0.05]">
                {!isLoading && !loadError && threads.length === 0 && (
                  <TableRow>
                    <TableCell className="px-5 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                      Belum ada percakapan.
                    </TableCell>
                  </TableRow>
                )}
                {threads.map((thread) => (
                  <TableRow key={thread.chatId}>
                    <TableCell className="px-5 py-4 text-start text-sm font-medium text-gray-800 dark:text-white/90">
                      {thread.welderName}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start text-sm text-gray-700 dark:text-gray-300">
                      {thread.hseName}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start text-sm text-gray-500 dark:text-gray-400 max-w-xs truncate">
                      {thread.lastMessage || "-"}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start text-sm text-gray-500 dark:text-gray-400">
                      {thread.lastMessageAt ? new Date(thread.lastMessageAt).toLocaleString("id-ID") : "-"}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start">
                      <Button size="sm" variant="outline" onClick={() => handleViewThread(thread)}>
                        Lihat
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </ComponentCard>

      <Modal isOpen={isOpen} onClose={closeModal} className="max-w-[560px] m-4">
        <div className="relative w-full p-4 overflow-y-auto bg-white no-scrollbar rounded-3xl dark:bg-gray-900 lg:p-8">
          <h4 className="mb-1 text-xl font-semibold text-gray-800 dark:text-white/90">
            {selectedThread?.welderName} &harr; {selectedThread?.hseName}
          </h4>
          <p className="mb-6 text-sm text-gray-500 dark:text-gray-400">Transkrip percakapan (mode pantau)</p>

          <div className="max-h-[50vh] space-y-3 overflow-y-auto pr-1">
            {isLoadingMessages && (
              <p className="text-sm text-gray-500 dark:text-gray-400">Memuat transkrip...</p>
            )}
            {!isLoadingMessages && messages.length === 0 && (
              <p className="text-sm text-gray-500 dark:text-gray-400">Belum ada pesan.</p>
            )}
            {messages.map((message) => (
              <div key={message.id} className="rounded-xl bg-gray-50 p-3 dark:bg-white/[0.03]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">{message.senderName}</span>
                  <span className="text-xs text-gray-400">
                    {message.createdAt ? new Date(message.createdAt).toLocaleString("id-ID") : ""}
                  </span>
                </div>
                <p className="mt-1 text-sm text-gray-800 dark:text-white/90">{message.text}</p>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end mt-6">
            <Button size="sm" variant="outline" onClick={closeModal}>
              Tutup
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
