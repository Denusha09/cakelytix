import { Cake } from 'lucide-react';import { Link } from 'react-router-dom';
export default function NotFoundPage(){return <main className="not-found"><Cake size={54}/><span>404</span><h1>This page is not on the menu.</h1><p>The address may have changed, or the page may no longer exist.</p><Link className="system-button" to="/">Return to Cakelytix</Link></main>}
