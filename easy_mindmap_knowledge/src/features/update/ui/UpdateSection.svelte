<script lang="ts">
  import IconArrowsClockwise from '~icons/ph/arrows-clockwise';
  import IconCheckCircle from '~icons/ph/check-circle-duotone';
  import IconDownload from '~icons/ph/download-simple';
  import IconPackage from '~icons/ph/package';
  import IconWarning from '~icons/ph/warning-circle';
  import { getI18n } from '@/i18n/i18n.svelte';
  import Button from '@/ui/Button.svelte';
  import Modal from '@/ui/Modal.svelte';
  import { parseNotes, pickNotes } from '../logic/changelog';
  import { formatMegabytes } from '../logic/format';
  import type { UpdateController } from '../logic/update-controller.svelte';
  import UpdateNotes from './UpdateNotes.svelte';
  import UpdateProgress from './UpdateProgress.svelte';

  interface Props {
    controller: UpdateController;
  }

  let { controller }: Props = $props();

  const i18n = getI18n();
  const headingId = $props.id();
  let confirming = $state(false);

  const info = $derived(controller.info);
  const size = $derived(info?.sizeBytes != null ? formatMegabytes(info.sizeBytes) : null);
  const hasNotes = $derived(pickNotes(parseNotes(info?.notes), i18n.locale).length > 0);
  const status = $derived(controller.status);
  const showCheck = $derived(status === 'idle' || status === 'checking' || status === 'upToDate');

  const errorKey = $derived(
    controller.errorStage === 'download'
      ? 'update.downloadFailed'
      : controller.errorStage === 'install'
        ? 'update.installFailed'
        : 'update.checkFailed',
  );

  function retry(): void {
    if (controller.errorStage === 'download') void controller.download();
    else if (controller.errorStage === 'install') void controller.install();
    else void controller.check();
  }

  function install(): void {
    confirming = false;
    void controller.install();
  }
</script>

<section class="flex flex-col gap-3" aria-labelledby={headingId}>
  <h3 id={headingId} class="sr-only">{i18n.t('update.heading')}</h3>

  <div class="flex flex-col gap-2 sm:flex-row">
    {#if status === 'error'}
      <p role="alert" class="flex min-w-0 flex-1 items-center gap-2.5 p-3 text-sm font-medium text-danger">
        <IconWarning class="size-5 shrink-0" aria-hidden="true" />
        <span class="min-w-0 wrap-break-word">{i18n.t(errorKey)}</span>
      </p>
      <Button variant="secondary" onclick={retry}>{i18n.t('update.retry')}</Button>
    {:else}
      <p
        role="status"
        class={[
          'flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-3 text-sm font-medium',
          status === 'upToDate'
            ? 'bg-leaf-done-soft text-leaf-done-ink'
            : showCheck
              ? 'bg-muted text-foreground'
              : 'bg-leaf-next-soft text-leaf-next-ink',
        ]}
      >
        {#if status === 'upToDate'}
          <IconCheckCircle class="size-5 shrink-0" aria-hidden="true" />
          <span>{i18n.t('update.upToDate')}</span>
        {:else if status === 'idle' || status === 'checking'}
          <IconArrowsClockwise
            class={['size-5 shrink-0', status === 'checking' && 'motion-safe:animate-spin']}
            aria-hidden="true"
          />
          <span>{i18n.t(status === 'checking' ? 'update.checking' : 'update.idle')}</span>
        {:else if info}
          {#if status === 'available' || status === 'downloading'}
            <IconDownload class="size-5 shrink-0" aria-hidden="true" />
          {:else}
            <IconPackage class="size-5 shrink-0" aria-hidden="true" />
          {/if}
          <span class="min-w-0 wrap-break-word">{i18n.t('update.available', { version: info.version })}</span>
        {/if}
      </p>
      {#if showCheck}
        <Button
          variant="secondary"
          class="shrink-0 text-sm transition-none motion-safe:transition-colors"
          disabled={status === 'checking'}
          onclick={() => controller.check()}
        >
          <IconArrowsClockwise class="size-4 shrink-0" aria-hidden="true" />
          {i18n.t('update.checkNow')}
        </Button>
      {/if}
    {/if}
  </div>

  {#if status === 'available' && info}
    {#if hasNotes}
      <div class="flex flex-col gap-1">
        <h3 class="text-sm font-semibold">{i18n.t('update.notes.heading')}</h3>
        <UpdateNotes notes={info.notes} />
      </div>
    {/if}
    <Button class="self-start" onclick={() => controller.download()}>
      {size !== null ? i18n.t('update.download', { size }) : i18n.t('update.downloadNoSize')}
    </Button>
  {:else if status === 'downloading'}
    <UpdateProgress {controller} {headingId} />
  {:else if status === 'ready'}
    <Button class="self-start" onclick={() => (confirming = true)}>{i18n.t('update.install')}</Button>
  {:else if status === 'installing'}
    <div class="flex flex-col gap-2">
      <Button class="self-start" disabled>{i18n.t('update.installing')}</Button>
      <progress class="h-2 w-full accent-primary" max="100" aria-label={i18n.t('update.installing')}></progress>
    </div>
  {/if}
</section>

<Modal open={confirming} title={i18n.t('update.modal.title')} onclose={() => (confirming = false)} showClose={false}>
  <p>
    {size !== null && info
      ? i18n.t('update.modal.body', { version: info.version, size })
      : i18n.t('update.modal.bodyNoSize', { version: info?.version ?? '' })}
  </p>
  {#if hasNotes && info}
    <div class="mt-3 flex flex-col gap-1">
      <h3 class="text-sm font-semibold">{i18n.t('update.notes.heading')}</h3>
      <UpdateNotes notes={info.notes} />
    </div>
  {/if}
  {#snippet footer()}
    <div class="flex flex-wrap justify-end gap-3">
      <Button variant="secondary" onclick={() => (confirming = false)}>{i18n.t('update.modal.later')}</Button>
      <Button onclick={install}>{i18n.t('update.modal.confirm')}</Button>
    </div>
  {/snippet}
</Modal>
