import { useState } from 'react';
import { Check, Copy, Download, FileText } from 'lucide-react';
import type { Language } from '../lib/types';
import { FASTMCP_CONFIG_SNIPPET, PROJECT_SPEC_DOCS, t } from '../lib/i18n';

interface McpSpecsSectionProps {
  language: Language;
  onCopyMcp?: () => void;
  onDownloadSpec?: (filename: string) => void;
}

export function McpSpecsSection({
  language,
  onCopyMcp,
  onDownloadSpec,
}: McpSpecsSectionProps) {
  const copy = t(language);
  const [copiedMcp, setCopiedMcp] = useState(false);
  const [activeDocIdx, setActiveDocIdx] = useState(0);

  const activeDoc = PROJECT_SPEC_DOCS[activeDocIdx];

  const handleCopyMcp = async () => {
    try {
      await navigator.clipboard.writeText(FASTMCP_CONFIG_SNIPPET);
    } catch {
      // Clipboard API may be blocked in some sandboxed frames; still confirm action for tour UX
    }
    setCopiedMcp(true);
    onCopyMcp?.();
    setTimeout(() => setCopiedMcp(false), 2000);
  };

  const handleDownloadDoc = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onDownloadSpec?.(filename);
  };

  return (
    <section id="mcp-specs" className="scroll-mt-20 space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-[#F5EFE6] headline-balance">
          {copy.mcpTitle}
        </h2>
        <p className="mt-1 text-sm text-[#A89B8C] max-w-3xl">
          {copy.mcpSubtitle}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-stretch">
        {/* FastMCP Config Panel */}
        <div className="lg:col-span-5 flex flex-col rounded-lg border border-[#2A231C] bg-[#13110F] overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-[#241E18] px-5 py-3.5">
            <div>
              <h3 className="text-sm font-semibold text-[#F5EFE6]">
                Claude Desktop & Cursor MCP
              </h3>
              <p className="text-xs text-[#8B7E70] mt-0.5">
                FastMCP · STDIO & Streamable HTTP
              </p>
            </div>
            <button
              type="button"
              data-tour="mcp-copy"
              onClick={handleCopyMcp}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[#3B3025] bg-[#1B1713] px-3 py-1.5 text-xs font-medium text-[#F5EFE6] transition-colors hover:border-[#F59E0B] hover:text-[#FBBF24] cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedMcp ? (
                <Check className="h-3.5 w-3.5 text-[#4ADE80]" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
              )}
              {copiedMcp ? copy.copied : copy.copyConfig}
            </button>
          </div>

          <pre
            dir="ltr"
            className="flex-1 overflow-x-auto bg-[#0C0A09] p-5 font-mono-tabular text-xs leading-relaxed text-[#E5D5C0]"
          >
            <code>{FASTMCP_CONFIG_SNIPPET}</code>
          </pre>

          <div className="border-t border-[#241E18] px-5 py-3 text-xs text-[#9C8E7E]">
            {language === 'ar'
              ? 'الأدوات المكشوفة عبر MCP: resolve_location · get_space_weather_conditions · assess_drone_flight · assess_agriculture_rtk · assess_hf_radio · assess_aurora_visibility'
              : 'Exposed MCP tools: resolve_location · get_space_weather_conditions · assess_drone_flight · assess_agriculture_rtk · assess_hf_radio · assess_aurora_visibility'}
          </div>
        </div>

        {/* 4 Exportable Markdown Specification Docs */}
        <div className="lg:col-span-7 flex flex-col rounded-lg border border-[#2A231C] bg-[#13110F] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#241E18] px-5 py-3">
            <div className="flex flex-wrap items-center gap-1.5" role="tablist">
              {PROJECT_SPEC_DOCS.map((doc, idx) => {
                const active = idx === activeDocIdx;
                return (
                  <button
                    key={doc.filename}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveDocIdx(idx)}
                    className={`min-h-[36px] rounded-md px-3 py-1 text-xs font-mono-tabular transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#262019] text-[#FBBF24] border border-[#493B2C]'
                        : 'text-[#A89B8C] hover:text-[#F5EFE6] border border-transparent'
                    }`}
                  >
                    {doc.filename}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => handleDownloadDoc(activeDoc.filename, activeDoc.content)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[#F59E0B] px-3.5 py-1.5 text-xs font-semibold text-[#090807] transition-colors hover:bg-[#FBBF24] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {copy.downloadDoc}
            </button>
          </div>

          <div className="p-5 flex-1 flex flex-col gap-3">
            <div className="flex items-start gap-2.5">
              <FileText className="h-4 w-4 text-[#F59E0B] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-semibold text-[#F5EFE6]">
                  {language === 'ar' ? activeDoc.titleAr : activeDoc.titleEn}
                </h3>
                <p className="text-xs text-[#9C8E7E] mt-0.5">
                  {language === 'ar' ? activeDoc.summaryAr : activeDoc.summaryEn}
                </p>
              </div>
            </div>

            <pre
              dir="ltr"
              className="flex-1 max-h-[240px] overflow-auto rounded-md border border-[#241E18] bg-[#0C0A09] p-4 font-mono-tabular text-xs leading-relaxed text-[#D8CEC2] whitespace-pre-wrap"
            >
              {activeDoc.content}
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}
