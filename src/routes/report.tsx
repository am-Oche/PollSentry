import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import {
  AlertTriangle,
  Crosshair,
  Mic,
  Search,
  Square,
  Upload,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  ApiError,
  createReport,
  getPollingUnits,
  type PollingUnit,
  type ProblemCategory,
  type Severity,
} from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'
import { DEMO_VOTER_USER, useDemoStore } from '@/stores/demo-store'
import { useLanguage } from '@/context/language-provider'
import { AuthDialog } from '@/components/auth-dialog'
import { LeafletMap } from '@/components/leaflet-map'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

export const Route = createFileRoute('/report')({
  component: ReportScreen,
})

function ReportScreen() {
  const { t } = useLanguage()
  const { user, accessToken } = useAuthStore()
  const { enabled: demoEnabled } = useDemoStore()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [authOpen, setAuthOpen] = useState(false)
  const [puSearch, setPuSearch] = useState('')
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(
    null
  )
  const [selectedPu, setSelectedPu] = useState<PollingUnit | null>(null)
  const [pinLat, setPinLat] = useState(9.0765)
  const [pinLng, setPinLng] = useState(7.4754)
  const [category, setCategory] = useState<ProblemCategory>('late_start')
  const [severity, setSeverity] = useState<Severity>('medium')
  const [whatHappened, setWhatHappened] = useState('')
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [videoFile, setVideoFile] = useState<File | null>(null)

  // Voice recording state (native MediaRecorder)
  const [recording, setRecording] = useState(false)
  const [voiceBlob, setVoiceBlob] = useState<Blob | null>(null)
  const [voicePreviewUrl, setVoicePreviewUrl] = useState<string | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])

  const puQuery = useQuery({
    queryKey: ['polling-units', puSearch, gpsCoords?.lat, gpsCoords?.lng, demoEnabled],
    queryFn: () =>
      getPollingUnits({
        q: puSearch,
        lat: gpsCoords?.lat,
        lng: gpsCoords?.lng,
        limit: 10,
      }),
  })

  useEffect(() => {
    if (!selectedPu && puQuery.data?.items.length) {
      const first = puQuery.data.items[0]
      setSelectedPu(first)
      setPinLat(first.latitude)
      setPinLng(first.longitude)
    }
  }, [puQuery.data, selectedPu])

  useEffect(() => {
    return () => {
      if (voicePreviewUrl) URL.revokeObjectURL(voicePreviewUrl)
    }
  }, [voicePreviewUrl])

  function handleUseGps() {
    if (!navigator.geolocation) {
      toast.error(t('GPS is not supported on this browser.', 'Browser no support GPS.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6))
        const lng = Number(pos.coords.longitude.toFixed(6))
        setGpsCoords({ lat, lng })
        setPinLat(lat)
        setPinLng(lng)
        toast.success(
          t('Sorted polling units nearest to your GPS.', 'We don sort polling units near you.')
        )
      },
      () => {
        // Fallback to Abuja center for demo convenience
        setGpsCoords({ lat: 9.0765, lng: 7.4754 })
        toast.info(
          t('GPS unavailable; showing Abuja center polling units.', 'GPS no gree; we show Abuja center units.')
        )
      }
    )
  }

  async function toggleVoiceRecord() {
    if (recording) {
      recorderRef.current?.stop()
      setRecording(false)
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      chunksRef.current = []
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
        setVoiceBlob(blob)
        if (voicePreviewUrl) URL.revokeObjectURL(voicePreviewUrl)
        setVoicePreviewUrl(URL.createObjectURL(blob))
        stream.getTracks().forEach((track) => track.stop())
      }
      recorder.start()
      recorderRef.current = recorder
      setRecording(true)
    } catch {
      toast.error(
        t(
          'Microphone permission unavailable. You can still submit text or photo.',
          'Mic no gree work. You still fit send text or photo.'
        )
      )
    }
  }

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!selectedPu) {
        throw new Error(t('Please select a polling unit.', 'Abeg pick polling unit.'))
      }
      return createReport(
        {
          polling_unit_name: selectedPu.name,
          polling_unit_code: selectedPu.code,
          latitude: pinLat,
          longitude: pinLng,
          what_happened: whatHappened,
          category,
          severity,
          photo: photoFile,
          video: videoFile,
          voice: voiceBlob,
        },
        accessToken
      )
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      toast.success(
        t(
          `Report saved (${res.report.polling_unit_name}). Waiting for a different observer to confirm.`,
          `Report don enter (${res.report.polling_unit_name}). Another observer go confirm am.`
        )
      )
      navigate({ to: '/map' })
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Failed to submit report'
      toast.error(msg)
    },
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!demoEnabled && (!user || !accessToken)) {
      setAuthOpen(true)
      return
    }
    submitMutation.mutate()
  }

  return (
    <div className='mx-auto max-w-3xl space-y-6'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div>
          <h1 className='text-2xl font-bold tracking-tight'>
            {t('Screen 1 — Report a Problem', 'Screen 1 — Report Wahala')}
          </h1>
          <p className='text-sm text-muted-foreground'>
            {t(
              'Voters and observers can report. A different observer must confirm before any alert goes out.',
              'Voters and observers fit report. Another observer must confirm before alert go comot.'
            )}
          </p>
        </div>
        {demoEnabled ? (
          <Badge variant='secondary' className='text-xs'>
            {t(
              `Demo Voter (${DEMO_VOTER_USER.email})`,
              `Demo Voter (${DEMO_VOTER_USER.email})`
            )}
          </Badge>
        ) : (
          !user && (
            <Button type='button' onClick={() => setAuthOpen(true)}>
              {t('Sign in to Report', 'Login to Report')}
            </Button>
          )
        )}
      </div>

      <form onSubmit={handleSubmit} className='space-y-6'>
        {/* Polling Unit Search */}
        <Card>
          <CardHeader>
            <CardTitle className='text-lg'>
              {t('1. Select Polling Unit', '1. Pick Polling Unit')}
            </CardTitle>
            <CardDescription>
              {t(
                'Search the seeded Abuja/FCT polling units or sort nearest using GPS.',
                'Search Abuja/FCT polling units or use GPS find di one near you.'
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className='space-y-3'>
            <div className='flex flex-col gap-2 sm:flex-row'>
              <div className='relative flex-1'>
                <Search className='absolute top-3 left-3 size-4 text-muted-foreground' />
                <Input
                  value={puSearch}
                  onChange={(e) => setPuSearch(e.target.value)}
                  placeholder={t(
                    'Type name, code, or LGA (e.g. Wuse, Kubwa, Bwari)...',
                    'Type name, code, or LGA (e.g. Wuse, Kubwa)...'
                  )}
                  className='h-11 ps-9'
                />
              </div>
              <Button
                type='button'
                variant='outline'
                className='h-11'
                onClick={handleUseGps}
              >
                <Crosshair className='size-4' />
                {t('Use GPS', 'Use GPS')}
              </Button>
            </div>

            <div className='grid max-h-48 gap-2 overflow-y-auto sm:grid-cols-2'>
              {puQuery.data?.items.map((pu) => {
                const active = selectedPu?.code === pu.code
                return (
                  <button
                    key={pu.id}
                    type='button'
                    onClick={() => {
                      setSelectedPu(pu)
                      setPinLat(pu.latitude)
                      setPinLng(pu.longitude)
                    }}
                    className={`flex flex-col items-start rounded-lg border p-3 text-left transition ${
                      active
                        ? 'border-primary bg-primary/10 ring-1 ring-primary'
                        : 'hover:bg-muted/60'
                    }`}
                  >
                    <span className='text-sm font-semibold'>{pu.name}</span>
                    <span className='text-xs text-muted-foreground'>
                      {pu.code} · {pu.lga}
                      {pu.distance_km !== undefined && pu.distance_km !== null
                        ? ` · ${pu.distance_km} km`
                        : ''}
                    </span>
                    <span
                      className={`mt-1.5 inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium ${
                        pu.observer_present
                          ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {pu.observer_present
                        ? t(
                            `Observer present · ${pu.observer_checked_in_at ? new Date(pu.observer_checked_in_at).toLocaleTimeString() : ''}`,
                            `Observer dey there · ${pu.observer_checked_in_at ? new Date(pu.observer_checked_in_at).toLocaleTimeString() : ''}`
                          )
                        : t(
                            'No observer checked in yet',
                            'No observer check in yet'
                          )}
                    </span>
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Problem Type, Severity, Description */}
        <Card>
          <CardHeader>
            <CardTitle className='text-lg'>
              {t('2. What happened?', '2. Wetin happen?')}
            </CardTitle>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='grid gap-4 sm:grid-cols-2'>
              <div className='space-y-2'>
                <Label htmlFor='category'>
                  {t('Problem Type', 'Type of Problem')}
                </Label>
                <Select
                  value={category}
                  onValueChange={(v) => setCategory(v as ProblemCategory)}
                >
                  <SelectTrigger id='category' className='h-11 w-full'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='vote_buying'>
                      {t('Vote buying', 'Dem dey share money for vote')}
                    </SelectItem>
                    <SelectItem value='violence_intimidation'>
                      {t('Violence / Intimidation', 'Wahala / Threat')}
                    </SelectItem>
                    <SelectItem value='missing_materials'>
                      {t('Missing materials', 'Voting materials no complete')}
                    </SelectItem>
                    <SelectItem value='late_start'>
                      {t('Late start', 'Voting start late')}
                    </SelectItem>
                    <SelectItem value='fake_inec_notice'>
                      {t('Fake INEC notice', 'Fake INEC paper')}
                    </SelectItem>
                    <SelectItem value='other'>{t('Other', 'Another thing')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className='space-y-2'>
                <Label htmlFor='severity'>{t('Severity', 'How serious')}</Label>
                <Select
                  value={severity}
                  onValueChange={(v) => setSeverity(v as Severity)}
                >
                  <SelectTrigger id='severity' className='h-11 w-full'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='low'>{t('Low', 'Small')}</SelectItem>
                    <SelectItem value='medium'>{t('Medium', 'Medium')}</SelectItem>
                    <SelectItem value='high'>{t('High', 'Serious')}</SelectItem>
                    <SelectItem value='critical'>
                      {t('Critical', 'Very Critical')}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className='space-y-2'>
              <Label htmlFor='what-happened'>
                {t('Describe what happened', 'Talk wetin happen')}
              </Label>
              <Textarea
                id='what-happened'
                required
                minLength={5}
                rows={4}
                value={whatHappened}
                onChange={(e) => setWhatHappened(e.target.value)}
                placeholder={t(
                  'Write clearly what you saw at the polling unit...',
                  'Write wetin you see for polling unit...'
                )}
              />
              <p className='text-xs text-muted-foreground'>
                {t('Auto place:', 'Auto place:')}{' '}
                {selectedPu ? `${selectedPu.name} (${selectedPu.code})` : '—'} ·{' '}
                {new Date().toLocaleTimeString()}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Evidence: Photo / Video / Voice */}
        <Card>
          <CardHeader>
            <CardTitle className='text-lg'>
              {t('3. Evidence (Optional)', '3. Photo / Video / Voice (Optional)')}
            </CardTitle>
            <CardDescription>
              {t(
                'Photo SHA-256 fingerprint runs silently in the background. Voice recording supports playback in any language.',
                'Photo SHA-256 lock go run quietly for background. Voice note fit play back in any language.'
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='grid gap-4 sm:grid-cols-2'>
              <div className='space-y-2'>
                <Label htmlFor='photo-upload'>
                  <Upload className='me-1 inline size-4' />
                  {t('Photo (Scene or Notice)', 'Photo (Scene or Notice)')}
                </Label>
                <Input
                  id='photo-upload'
                  type='file'
                  accept='image/*'
                  onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                />
                {photoFile && (
                  <Badge variant='secondary'>{photoFile.name}</Badge>
                )}
              </div>

              <div className='space-y-2'>
                <Label htmlFor='video-upload'>
                  {t('Video (Optional)', 'Video (Optional)')}
                </Label>
                <Input
                  id='video-upload'
                  type='file'
                  accept='video/*'
                  onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)}
                />
              </div>
            </div>

            <div className='space-y-2 rounded-lg border p-3'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <span className='text-sm font-medium'>
                  {t('Voice note (tap to record & playback)', 'Voice note (tap record & play)')}
                </span>
                <Button
                  type='button'
                  variant={recording ? 'destructive' : 'outline'}
                  size='lg'
                  className='h-11'
                  onClick={toggleVoiceRecord}
                >
                  {recording ? (
                    <>
                      <Square className='size-4' />
                      {t('Stop Recording', 'Stop Record')}
                    </>
                  ) : (
                    <>
                      <Mic className='size-4' />
                      {t('Record Voice Note', 'Record Voice')}
                    </>
                  )}
                </Button>
              </div>
              {voicePreviewUrl && (
                <audio controls src={voicePreviewUrl} className='mt-2 w-full' />
              )}
            </div>
          </CardContent>
        </Card>

        {/* Draggable Map Pin */}
        <Card>
          <CardHeader>
            <CardTitle className='text-lg'>
              {t('4. Pin Exact Spot on Map', '4. Put Pin for Map')}
            </CardTitle>
            <CardDescription>
              {t(
                `Drag the red pin or tap anywhere on the map (${pinLat}, ${pinLng})`,
                `Drag di red pin or tap map (${pinLat}, ${pinLng})`
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LeafletMap
              center={[pinLat, pinLng]}
              zoom={13}
              draggablePin={{
                latitude: pinLat,
                longitude: pinLng,
                onChange: (lat, lng) => {
                  setPinLat(lat)
                  setPinLng(lng)
                },
              }}
            />
          </CardContent>
        </Card>

        <Button
          type='submit'
          size='lg'
          className='h-12 w-full text-base font-semibold'
          disabled={submitMutation.isPending}
        >
          <AlertTriangle className='size-5' />
          {submitMutation.isPending
            ? t('Submitting...', 'Dey send...')
            : t('Submit Report', 'Send Report')}
        </Button>
      </form>

      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} />
    </div>
  )
}
