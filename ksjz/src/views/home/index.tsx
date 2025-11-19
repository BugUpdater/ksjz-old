// import './Home.css'

const isLocalhost = window.location.hostname === 'localhost'

function Home() {
  return (
      <div>
        <h1>Home</h1>
        {isLocalhost && <a href="/edit-page">edit-page</a>}
      </div>
  )
}

export default Home
