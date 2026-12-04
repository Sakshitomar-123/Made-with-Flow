import dynamic from 'next/dynamic';
import Head from 'next/head';
import { useRouter } from 'next/router';

/**
 * React Flow touches `window`, so the builder only ever renders on the client.
 */
const Builder = dynamic(() => import('../../components/Builder'), {
  ssr: false,
  loading: () => (
    <div className="wf-loading">
      <div className="wf-loading-mark">⌁</div>
      <p>Loading canvas…</p>
    </div>
  ),
});

export default function BuilderPage() {
  const router = useRouter();
  const id = typeof router.query.id === 'string' ? router.query.id : null;

  return (
    <>
      <Head>
        <title>Builder · Workflow Builder POC</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      {router.isReady ? <Builder workflowId={id} /> : <div className="wf-loading">Loading…</div>}
    </>
  );
}
