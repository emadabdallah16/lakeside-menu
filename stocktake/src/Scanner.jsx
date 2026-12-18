import React, { useRef, useState, useEffect } from 'react'
import { Camera, X, ArrowRight, Barcode, Flashlight, FlashlightOff } from 'lucide-react'
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader'
import wasm from 'zxing-wasm/reader/zxing_reader.wasm?url'
prepareZXingModule({ overrides: { locateFile: () => wasm } })

function Beams() {
  return (
    <div className="aim" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
      <svg viewBox="0 0 178 78" preserveAspectRatio="none">
        {[
          2, 6, 11, 18, 21, 26, 34, 38, 47, 52, 58, 65, 69, 75, 83, 87, 91, 99, 106, 110, 118, 122, 127,
          136, 140, 146, 151, 155, 163, 169, 175,
        ].map((x, i) => (
          <rect key={x} x={x} y={0} width={[2, 2, 4, 1, 2, 5, 2, 4, 2, 3, 4, 1][i % 12]} height={78} />
        ))}
      </svg>
      <div className="beam" />
    </div>
  )
}

export default function Scanner({ lookup, autoStart, paused }) {
  const [camera, setCamera] = useState(autoStart)
  const [ready, setReady] = useState(false)
  const [flash, setFlash] = useState(null)
  const [error, setError] = useState('')
  const [code, setCode] = useState('')
  const video = useRef()
  useEffect(() => {
    if (paused) setCamera(false)
  }, [paused])
  const onCode = useRef(lookup)
  onCode.current = lookup

  useEffect(() => {
    if (!camera) return
    const el = video.current
    let stopped = false,
      stream,
      timer
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    function stop() {
      stopped = true
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
      el.srcObject = null
    }
    function hide() {
      if (document.hidden) {
        stop()
        setCamera(false)
      }
    }
    async function decode() {
      if (stopped) return
      if (el.readyState >= 2 && el.videoWidth) {
        const w = el.videoWidth,
          h = el.videoHeight
        // Match object-fit:cover, decoding only the visible center strip.
        const ratio = el.clientWidth / el.clientHeight
        const sw = Math.min(w, h * ratio) * 0.94,
          sh = Math.min(h, w / ratio) * 0.62
        canvas.width = Math.min(sw, 1500)
        canvas.height = (canvas.width * sh) / sw
        ctx.drawImage(el, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height)
        const [result] = await readBarcodes(ctx.getImageData(0, 0, canvas.width, canvas.height), {
          formats: ['EANUPC', 'Code128', 'Code39', 'ITF'],
          maxNumberOfSymbols: 1,
          tryHarder: true,
        })
        if (stopped) return
        if (result?.text) {
          stop()
          setCamera(false)
          onCode.current(result.text)
          return
        }
      }
      timer = setTimeout(() => decode().catch(problem), 165)
    }
    function problem(e) {
      if (stopped) return
      stop()
      setCamera(false)
      setError(
        e.name === 'NotAllowedError'
          ? 'Allow camera access in Safari settings or enter the barcode below.'
          : !window.isSecureContext
            ? 'Camera access requires HTTPS. You can enter the barcode below.'
            : 'Camera unavailable. Try again or enter the barcode below.',
      )
    }
    async function start() {
      setReady(false)
      setFlash(null)
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      })
      if (stopped) return stop()
      el.srcObject = stream
      await el.play()
      if (stopped) return
      const track = stream.getVideoTracks()[0]
      if (track.getCapabilities?.().torch) setFlash(false)
      track.onended = () => problem(new Error())
      setReady(true)
      await decode()
    }
    document.addEventListener('visibilitychange', hide)
    start().catch(problem)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', hide)
    }
  }, [camera])

  async function torch() {
    try {
      await video.current.srcObject
        .getVideoTracks()[0]
        .applyConstraints({ advanced: [{ torch: !flash }] })
      setFlash(!flash)
    } catch {
      setFlash(null)
    }
  }
  return (
    <section className="scan card">
      <div className={'finder ' + (camera ? 'active' : '')}>
        {camera && (
          <>
            <video ref={video} playsInline muted autoPlay />
            <button className="stop" aria-label="Stop camera" onClick={() => setCamera(false)}>
              <X />
            </button>
            {flash !== null && (
              <button className="torch" aria-label="Toggle light" onClick={torch}>
                {flash ? <FlashlightOff /> : <Flashlight />}
              </button>
            )}
          </>
        )}
        <Beams />
        {camera ? (
          <span className="tip">{ready ? 'Center the barcode in the frame' : 'Opening camera…'}</span>
        ) : (
          <button
            className="open"
            onClick={() => {
              setError('')
              setCamera(true)
            }}
          >
            <Camera size={21} />
            Open camera
          </button>
        )}
      </div>
      <form
        className="manual"
        onSubmit={(e) => {
          e.preventDefault()
          if (code.trim()) {
            setCamera(false)
            setError('')
            lookup(code.trim())
          }
        }}
      >
        {error && <p role="alert">{error}</p>}
        <label htmlFor="code">Enter barcode or SKU</label>
        <div className="entry">
          <Barcode size={23} />
          <input
            id="code"
            placeholder="Type or scan a code"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            maxLength={80}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <button aria-label="Look up item" disabled={!code.trim()}>
            <ArrowRight size={21} />
          </button>
        </div>
      </form>
    </section>
  )
}
