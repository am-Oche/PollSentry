import { useEffect, useRef } from 'react'
import { Camera, Check, Mic, Square, Video } from 'lucide-react'
import { toast } from 'sonner'
import type { ReportDraft } from '@/stores/report-draft-store'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { NoticeBox } from '@/components/notice-box'

interface FilePickProps {
  id: string
  icon: typeof Camera
  label: string
  accept: string
  file: File | null
  onChange: (file: File | null) => void
}

function FilePick({
  id,
  icon: Icon,
  label,
  accept,
  file,
  onChange,
}: FilePickProps) {
  return (
    <label
      htmlFor={id}
      className={cn(
        'relative flex min-h-14 cursor-pointer items-center gap-3 border-b py-3 font-semibold hover:bg-accent has-focus-visible:ring-[3px] has-focus-visible:ring-ring',
        file && 'text-brand'
      )}
    >
      <Icon aria-hidden className='size-5 shrink-0 text-brand' />
      <span className='min-w-0'>
        {label}
        {file && (
          <span className='block truncate text-sm font-normal'>
            {file.name}
          </span>
        )}
      </span>
      {file && <Check aria-hidden className='ms-auto size-5 shrink-0' />}
      <input
        id={id}
        type='file'
        accept={accept}
        className='sr-only'
        onChange={(e) => {
          // Closing the picker without a choice keeps the old file
          const picked = e.target.files?.[0]
          if (picked) onChange(picked)
        }}
      />
    </label>
  )
}

/** A page reload drops files. Say so, or the person sends without them. */
export function LostFileNote() {
  const { t } = useLanguage()
  return (
    <NoticeBox tone='careful' role='status' data-testid='lost-file'>
      {t(
        'The page loaded again, so your photo, video or voice note is gone. Please add it again.',
        'The page load again, so your photo, video or voice note don comot. Abeg add am again.'
      )}
    </NoticeBox>
  )
}

interface ReportProofStepProps {
  draft: ReportDraft
  onChange: (patch: Partial<ReportDraft>) => void
  recording: boolean
  onRecording: (recording: boolean) => void
}

/** Words, or a photo, video or voice note for somebody who does not write */
export function ReportProofStep({
  draft,
  onChange,
  recording,
  onRecording,
}: ReportProofStepProps) {
  const { t } = useLanguage()
  const recorderRef = useRef<MediaRecorder | null>(null)
  const { words, photo, video, voice } = draft

  // Leaving this step turns the microphone off. What was said is kept.
  useEffect(() => {
    return () => {
      const recorder = recorderRef.current
      if (recorder?.state === 'recording') recorder.stop()
    }
  }, [])

  async function toggleVoice() {
    if (recording) {
      recorderRef.current?.stop()
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      const chunks: Blob[] = []
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data)
      }
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' })
        onChange({ voice: { blob, url: URL.createObjectURL(blob) } })
        stream.getTracks().forEach((track) => track.stop())
        onRecording(false)
      }
      recorder.start()
      recorderRef.current = recorder
      onRecording(true)
    } catch {
      toast.error(
        t(
          'The microphone is not available. You can still write or add a photo.',
          'Mic no gree work. You still fit write or add photo.'
        )
      )
    }
  }

  return (
    <div className='space-y-4'>
      {draft.lostFile && <LostFileNote />}
      <div className='space-y-2'>
        <Label htmlFor='what-happened'>
          {t('Write what you saw', 'Write wetin you see')}
        </Label>
        <Textarea
          id='what-happened'
          rows={4}
          value={words}
          onChange={(e) => onChange({ words: e.target.value })}
          placeholder={t(
            'Example: Voting has not started. People are waiting.',
            'Example: Voting never start. People dey wait.'
          )}
        />
        <p className='text-sm text-muted-foreground'>
          {t(
            'Do not write your name or phone number.',
            'No write your name or phone number.'
          )}
        </p>
      </div>

      <div>
        <p className='border-b pb-3 font-semibold'>
          {t(
            'Prefer not to write? Add one of these.',
            'You no wan write? Add one of these.'
          )}
        </p>
        <FilePick
          id='photo-upload'
          icon={Camera}
          label={t('Add a photo', 'Add photo')}
          accept='image/*'
          file={photo}
          onChange={(file) => onChange({ photo: file })}
        />
        <FilePick
          id='video-upload'
          icon={Video}
          label={t('Add a video', 'Add video')}
          accept='video/*'
          file={video}
          onChange={(file) => onChange({ video: file })}
        />
        <Button
          type='button'
          variant={recording ? 'destructive' : 'ghost'}
          onClick={toggleVoice}
          data-testid='voice-note-button'
          className={cn(
            'h-14 w-full justify-start gap-3 text-base',
            !recording && 'rounded-none border-b border-b-border px-0'
          )}
        >
          {recording ? (
            <Square className='size-5' />
          ) : (
            <Mic className='size-5 text-brand' />
          )}
          {recording
            ? t('Stop recording', 'Stop recording')
            : voice
              ? t('Record again', 'Record again')
              : t('Record your voice', 'Record your voice')}
        </Button>
      </div>
      {voice && <audio controls src={voice.url} className='w-full' />}
      <p className='text-sm text-muted-foreground'>
        {t(
          'We try to hide faces in your photo before the public sees it.',
          'We dey try hide face for your photo before public see am.'
        )}
      </p>
    </div>
  )
}
