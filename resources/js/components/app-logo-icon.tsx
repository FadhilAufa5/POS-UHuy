import type { SVGAttributes } from 'react';

export default function AppLogoIcon(props: SVGAttributes<SVGElement>) {
    return (
        <svg
            {...props}
            viewBox="0 0 32 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
        >
            <path
                d="M7.5 6.5V16.5C7.5 21.1944 11.3056 25 16 25C20.6944 25 24.5 21.1944 24.5 16.5V6.5"
                stroke="currentColor"
                strokeWidth="3.2"
                strokeLinecap="round"
            />
            <circle cx="16" cy="14" r="2.6" fill="currentColor" />
        </svg>
    );
}
