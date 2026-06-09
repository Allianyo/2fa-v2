"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import jsQR from "jsqr"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { parseOtpauthUri } from "@/lib/otpauth"

type Tab = "manual" | "scan" | "upload"

const DEFAULT_CAMERA_STATUS = "点击下方按钮启动摄像头"

export function AddKeyDialog({
  open,
  onOpenChange,
  onAdd,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAdd: (name: string, secret: string, remark: string) => Promise<string | null>
}) {
  const [tab, setTab] = useState<Tab>("manual")
  const [name, setName] = useState("")
  const [secret, setSecret] = useState("")
  const [remark, setRemark] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [cameraStatus, setCameraStatus] = useState(DEFAULT_CAMERA_STATUS)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const scanTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const previewUrlRef = useRef<string | null>(null)

  // 命令式停止摄像头（无 setState，可安全用于 effect/cleanup）
  const stopCameraImperative = useCallback(() => {
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current)
      scanTimerRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    if (videoRef.current) videoRef.current.srcObject = null
  }, [])

  // 命令式撤销预览 URL（无 setState）
  const revokePreviewImperative = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }
  }, [])

  // 事件处理用：停摄像头并复位状态文案
  const stopScanner = useCallback(() => {
    stopCameraImperative()
    setCameraStatus(DEFAULT_CAMERA_STATUS)
  }, [stopCameraImperative])

  const clearPreview = useCallback(() => {
    revokePreviewImperative()
    setPreviewUrl(null)
  }, [revokePreviewImperative])

  const processQrCode = useCallback((data: string) => {
    const parsed = parseOtpauthUri(data)
    if (!parsed) {
      setError("仅支持 otpauth://totp/ 格式的二维码")
      return
    }
    setName(parsed.name)
    setSecret(parsed.secret)
    setError(null)
    setTab("manual")
  }, [])

  const scanFrame = useCallback(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || !streamRef.current) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const code = jsQR(imageData.data, imageData.width, imageData.height)
    if (code && code.data) {
      stopScanner()
      processQrCode(code.data)
    }
  }, [processQrCode, stopScanner])

  const startScanner = useCallback(async () => {
    setError(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("浏览器不支持摄像头访问")
      return
    }
    setCameraStatus("正在请求摄像头权限...")
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
      })
      streamRef.current = stream
      const video = videoRef.current
      const canvas = canvasRef.current
      if (!video || !canvas) return
      video.srcObject = stream
      await video.play()
      canvas.width = video.videoWidth || 640
      canvas.height = video.videoHeight || 480
      setCameraStatus("扫描中...")
      scanTimerRef.current = setInterval(scanFrame, 200)
    } catch (err) {
      stopScanner()
      const errName = (err as DOMException)?.name
      if (errName === "NotAllowedError") setError("摄像头权限被拒绝, 请在浏览器设置中允许")
      else if (errName === "NotFoundError") setError("未检测到摄像头设备")
      else {
        console.error("摄像头错误:", err)
        setError("摄像头启动失败, 请检查设备和权限设置")
      }
      setCameraStatus("摄像头启动失败")
    }
  }, [scanFrame, stopScanner])

  const handleFile = useCallback(
    (file: File) => {
      setError(null)
      if (!file.type.match(/^image\/(png|jpeg|webp)$/)) {
        setError("仅支持 PNG/JPG/WEBP 格式图片")
        return
      }
      if (file.size > 5 * 1024 * 1024) {
        setError("图片文件过大, 请选择小于 5MB 的图片")
        return
      }
      revokePreviewImperative()
      const url = URL.createObjectURL(file)
      previewUrlRef.current = url
      setPreviewUrl(url)

      // 复用同一个 object URL 做预览与解码：避免为同一文件创建两个 URL；
      // 该 URL 由 previewUrlRef 统一持有，在切 tab / 关闭 / 卸载时通过 revokePreviewImperative 撤销。
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement("canvas")
        canvas.width = img.width
        canvas.height = img.height
        const ctx = canvas.getContext("2d")
        if (!ctx) return
        ctx.drawImage(img, 0, 0)
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const code = jsQR(imageData.data, imageData.width, imageData.height)
        if (code && code.data) {
          processQrCode(code.data)
        } else {
          setError("图片中未识别到二维码")
        }
      }
      img.onerror = () => {
        setError("图片加载失败")
      }
      img.src = url
    },
    [processQrCode, revokePreviewImperative],
  )

  // 切 tab：离开扫描页停摄像头；离开上传页清预览
  const handleTabChange = (value: string) => {
    stopScanner()
    if (value !== "upload") clearPreview()
    setTab(value as Tab)
  }

  // 打开时重置可见状态（渲染期调整模式，避免 effect 内 setState）
  const [prevOpen, setPrevOpen] = useState(false)
  if (open !== prevOpen) {
    setPrevOpen(open)
    if (open) {
      setTab("manual")
      setName("")
      setSecret("")
      setRemark("")
      setError(null)
      setPreviewUrl(null)
      setCameraStatus(DEFAULT_CAMERA_STATUS)
    }
  }

  // 关闭时的命令式清理（无 setState）
  useEffect(() => {
    if (open) return
    stopCameraImperative()
    revokePreviewImperative()
  }, [open, stopCameraImperative, revokePreviewImperative])

  // 卸载清理（无 setState）
  useEffect(() => {
    return () => {
      stopCameraImperative()
      revokePreviewImperative()
    }
  }, [stopCameraImperative, revokePreviewImperative])

  // 粘贴图片（仅上传页）
  useEffect(() => {
    if (!open || tab !== "upload") return
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items
      if (!items) return
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile()
          if (file) handleFile(file)
          break
        }
      }
    }
    document.addEventListener("paste", onPaste)
    return () => document.removeEventListener("paste", onPaste)
  }, [open, tab, handleFile])

  const handleAdd = async () => {
    setError(null)
    const err = await onAdd(name, secret, remark)
    if (err) {
      setError(err)
      return
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>添加新密钥</DialogTitle>
        </DialogHeader>

        <Tabs value={tab} onValueChange={handleTabChange}>
          <TabsList className="w-full">
            <TabsTrigger value="manual" className="flex-1">
              手动输入
            </TabsTrigger>
            <TabsTrigger value="scan" className="flex-1">
              扫描
            </TabsTrigger>
            <TabsTrigger value="upload" className="flex-1">
              上传
            </TabsTrigger>
          </TabsList>

          <TabsContent value="manual" className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label htmlFor="key-name">名称</Label>
              <Input
                id="key-name"
                placeholder="例如: GitHub"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="key-secret">密钥</Label>
              <Input
                id="key-secret"
                className="font-mono"
                placeholder="Base32 密钥"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="key-remark">备注（可选）</Label>
              <Input
                id="key-remark"
                placeholder="例如: 绑定的邮箱或用途"
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
              />
            </div>
          </TabsContent>

          <TabsContent value="scan" className="space-y-3 pt-2">
            <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-black">
              <video ref={videoRef} playsInline className="size-full object-cover" />
              <canvas ref={canvasRef} className="hidden" />
              <div className="border-primary pointer-events-none absolute top-1/2 left-1/2 size-3/5 -translate-x-1/2 -translate-y-1/2 rounded-md border-2 shadow-[0_0_0_9999px_rgba(0,0,0,0.3)]" />
            </div>
            <p className="text-muted-foreground text-center text-sm">{cameraStatus}</p>
            <Button className="w-full" onClick={startScanner}>
              启动摄像头
            </Button>
          </TabsContent>

          <TabsContent value="upload" className="space-y-3 pt-2">
            <UploadZone onFile={handleFile} />
            {previewUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt="二维码预览" className="mx-auto max-h-48 rounded-md" />
            )}
          </TabsContent>
        </Tabs>

        {error && <p className="text-destructive text-sm">{error}</p>}

        <DialogFooter className="gap-2 sm:gap-2">
          {tab === "manual" ? (
            <>
              <Button variant="secondary" className="flex-1" onClick={() => onOpenChange(false)}>
                取消
              </Button>
              <Button className="flex-1" onClick={handleAdd}>
                添加
              </Button>
            </>
          ) : (
            <Button variant="secondary" className="w-full" onClick={() => onOpenChange(false)}>
              取消
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function UploadZone({ onFile }: { onFile: (file: File) => void }) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [dragover, setDragover] = useState(false)

  return (
    <>
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setDragover(true)
        }}
        onDragLeave={() => setDragover(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragover(false)
          const file = e.dataTransfer.files[0]
          if (file) onFile(file)
        }}
        className={
          "text-muted-foreground cursor-pointer rounded-md border-2 border-dashed p-8 text-center transition-colors " +
          (dragover ? "border-primary bg-accent/40" : "")
        }
      >
        <p className="font-medium">点击选择、拖拽或粘贴图片</p>
        <p className="text-muted-foreground/70 mt-1 text-xs">支持 PNG / JPG / WEBP</p>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onFile(file)
          e.target.value = ""
        }}
      />
    </>
  )
}
