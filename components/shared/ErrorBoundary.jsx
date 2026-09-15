import React from 'react'

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null, info: null }
  }
  
  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }
  
  componentDidCatch(error, info) {
    console.error('ErrorBoundary caught:', error, info)
    this.setState({ info })
  }
  
  render() {
    if (this.state.hasError) {
      return (
        <div style={{padding:'20px',background:'#fff5f5',border:'1px solid #c0392b',borderRadius:'8px',margin:'20px',fontFamily:'monospace',fontSize:'12px'}}>
          <h3 style={{color:'#c0392b',marginBottom:'8px'}}>Error en componente</h3>
          <p style={{color:'#333',marginBottom:'8px'}}>{this.state.error?.message}</p>
          {this.state.info && (
            <pre style={{background:'#f9f9f9',padding:'8px',overflow:'auto',maxHeight:'200px',fontSize:'10px'}}>
              {this.state.info.componentStack}
            </pre>
          )}
          <button onClick={() => this.setState({hasError:false,error:null,info:null})} style={{marginTop:'8px',padding:'4px 12px',background:'#c0392b',color:'white',border:'none',borderRadius:'4px',cursor:'pointer'}}>
            Reintentar
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
